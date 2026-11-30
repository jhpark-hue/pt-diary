import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  TextInput,
  FlatList,
  ActivityIndicator,
  Image,
  Alert,
  Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navGoBack } from "@/src/navigation/navigationRef";
import * as Recorder from "@/lib/audio-recorder";
import * as Speech from "@/lib/tts";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import type { ChatMessage } from "@/types/auth";

const athenaAvatar = require("@/assets/athena-avatar.png");

const ATHENA_GOLD = "#D4AF37";
const ATHENA_NAVY = "#1B2A4A";
const ATHENA_BG = "#0F1B33";

const QUICK_ACTIONS = [
  { label: "오늘의 운동 추천", icon: "fitness" as const },
  { label: "식단 조언", icon: "nutrition" as const },
  { label: "자세 교정 팁", icon: "body" as const },
  { label: "동기부여", icon: "flash" as const },
];

// RN Web's Alert.alert is a no-op in the browser — fall back to window.alert
// so voice-input errors are actually visible on web.
function showAlert(title: string, message: string) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

function generateId() {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export default function AthenaScreen() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const flatListRef = useRef<FlatList>(null);
  const isRecordingRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    return () => {
      Speech.stop();
      if (isRecordingRef.current) {
        isRecordingRef.current = false;
        Recorder.cancelRecording().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (isRecording) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.3, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  const speakText = useCallback((text: string, msgId: string) => {
    Speech.stop();
    setIsSpeaking(true);
    setSpeakingMsgId(msgId);

    const cleanText = text
      .replace(/[*#_~`]/g, "")
      .replace(/\n{2,}/g, "\n")
      .trim();

    Speech.speak(cleanText, {
      language: "ko-KR",
      pitch: 0.95,
      rate: 0.88,
      onDone: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      },
      onStopped: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      },
      onError: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      },
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    Speech.stop();
    setIsSpeaking(false);
    setSpeakingMsgId(null);
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = { id: generateId(), role: "user", content: text.trim() };
    const currentMessages = [...messages, userMsg];
    setMessages(currentMessages);
    setInputText("");
    setIsLoading(true);

    try {
      const history = currentMessages.map((m) => ({ role: m.role, content: m.content }));
      const res = await apiRequest("POST", "/api/ai/athena-chat", { messages: history });
      const data = await res.json();

      const replyText = data.reply || "죄송합니다, 잠시 후 다시 시도해 주세요.";
      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: replyText,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (autoSpeak) {
        setTimeout(() => speakText(replyText, assistantMsg.id), 300);
      }
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: "연결에 문제가 발생했어요. 잠시 후 다시 시도해 주세요.",
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [messages, isLoading, autoSpeak, speakText]);

  const startRecording = useCallback(async () => {
    try {
      const granted = await Recorder.requestPermission();
      if (!granted) {
        showAlert("권한 필요", "음성 입력을 위해 마이크 권한이 필요합니다.");
        return;
      }

      await Recorder.startRecording();
      isRecordingRef.current = true;
      setIsRecording(true);
    } catch (err) {
      console.error("Recording start error:", err);
      showAlert("오류", "녹음을 시작할 수 없어요.");
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;

    setIsRecording(false);
    setIsTranscribing(true);

    try {
      const result = await Recorder.stopRecording();

      if (!result) {
        setIsTranscribing(false);
        return;
      }

      const res = await apiRequest("POST", "/api/ai/speech-to-text", {
        audioBase64: result.base64,
        mimeType: result.mimeType,
      });
      const data = await res.json();

      if (data.text && data.text.trim()) {
        sendMessage(data.text.trim());
      } else {
        showAlert("음성 인식", "음성을 인식하지 못했어요. 다시 시도해 주세요.");
      }
    } catch (err: any) {
      console.error("STT error:", err);
      let serverMessage: string | null = null;
      const raw = typeof err?.message === "string" ? err.message : "";
      const jsonStart = raw.indexOf("{");
      if (jsonStart >= 0) {
        try {
          const parsed = JSON.parse(raw.slice(jsonStart));
          if (parsed && typeof parsed.message === "string" && parsed.message.trim()) {
            serverMessage = parsed.message.trim();
          }
        } catch {}
      }
      showAlert("음성 인식", serverMessage || "음성 인식 중 문제가 발생했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsTranscribing(false);
    }
  }, [sendMessage]);

  const handleQuickAction = (label: string) => {
    sendMessage(label);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === "user";
    const isCurrentlySpeaking = speakingMsgId === item.id;
    return (
      <View style={[msgStyles.row, isUser ? msgStyles.rowUser : msgStyles.rowAssistant]}>
        {!isUser && (
          <Image source={athenaAvatar} style={msgStyles.avatarImg} />
        )}
        <View style={[msgStyles.bubble, isUser ? msgStyles.bubbleUser : msgStyles.bubbleAssistant]}>
          <Text style={[msgStyles.bubbleText, isUser ? msgStyles.textUser : msgStyles.textAssistant]}>
            {item.content}
          </Text>
          {!isUser && (
            <Pressable
              style={msgStyles.speakerBtn}
              onPress={() => isCurrentlySpeaking ? stopSpeaking() : speakText(item.content, item.id)}
            >
              <Ionicons
                name={isCurrentlySpeaking ? "volume-high" : "volume-medium-outline"}
                size={16}
                color={isCurrentlySpeaking ? ATHENA_GOLD : "#9CA3AF"}
              />
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const showWelcome = messages.length === 0;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: Platform.OS === "web" ? 115 : insets.top + 48 }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <View style={styles.header}>
        <Pressable onPress={() => navGoBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={ATHENA_GOLD} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Image source={athenaAvatar} style={styles.headerAvatar} />
          <Text style={styles.headerTitle}>아테나</Text>
        </View>
        <Pressable
          style={[styles.headerBadge, autoSpeak && styles.headerBadgeActive]}
          onPress={() => {
            setAutoSpeak(!autoSpeak);
            if (isSpeaking) stopSpeaking();
          }}
        >
          <Ionicons
            name={autoSpeak ? "volume-high" : "volume-mute"}
            size={14}
            color={ATHENA_GOLD}
          />
          <Text style={styles.headerBadgeText}>{autoSpeak ? "음성 ON" : "음성 OFF"}</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        {showWelcome ? (
          <View style={styles.welcomeContainer}>
            <View style={styles.welcomeIconWrap}>
              <Image source={athenaAvatar} style={styles.welcomeAvatar} />
            </View>
            <Text style={styles.welcomeTitle}>AI 트레이너 아테나</Text>
            <Text style={styles.welcomeSubtitle}>
              지혜의 여신이 당신의 피트니스 여정을 안내합니다
            </Text>
            <View style={styles.voiceHint}>
              <Ionicons name="mic" size={16} color={ATHENA_GOLD} />
              <Text style={styles.voiceHintText}>마이크 버튼을 눌러 음성으로 대화하세요</Text>
            </View>
            <View style={styles.quickActions}>
              {QUICK_ACTIONS.map((action) => (
                <Pressable
                  key={action.label}
                  style={styles.quickActionBtn}
                  onPress={() => handleQuickAction(action.label)}
                >
                  <Ionicons name={action.icon as any} size={18} color={ATHENA_GOLD} />
                  <Text style={styles.quickActionText}>{action.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          />
        )}

        {isLoading && (
          <View style={styles.typingRow}>
            <Image source={athenaAvatar} style={styles.typingAvatar} />
            <ActivityIndicator size="small" color={ATHENA_GOLD} />
            <Text style={styles.typingText}>아테나가 답변 중...</Text>
          </View>
        )}

        {isTranscribing && (
          <View style={styles.typingRow}>
            <Ionicons name="mic" size={18} color={ATHENA_GOLD} />
            <ActivityIndicator size="small" color={ATHENA_GOLD} />
            <Text style={styles.typingText}>음성 인식 중...</Text>
          </View>
        )}

        {!showWelcome && (
          <View style={styles.quickActionsInline}>
            {QUICK_ACTIONS.map((action) => (
              <Pressable
                key={action.label}
                style={styles.quickActionChip}
                onPress={() => handleQuickAction(action.label)}
                disabled={isLoading}
              >
                <Text style={styles.quickActionChipText}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View style={[styles.inputBar, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 12) }]}>
        <Animated.View style={{ transform: [{ scale: isRecording ? pulseAnim : 1 }] }}>
          <Pressable
            style={[styles.micBtn, isRecording && styles.micBtnRecording]}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={isLoading || isTranscribing}
          >
            <Ionicons
              name={isRecording ? "stop" : "mic"}
              size={20}
              color={isRecording ? "#FFFFFF" : ATHENA_GOLD}
            />
          </Pressable>
        </Animated.View>

        {isRecording ? (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>녹음 중... 탭하여 중지</Text>
          </View>
        ) : (
          <TextInput
            style={styles.input}
            placeholder="아테나에게 물어보세요..."
            placeholderTextColor="#6B7280"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
            editable={!isLoading && !isTranscribing}
            onSubmitEditing={() => sendMessage(inputText)}
            returnKeyType="send"
          />
        )}

        <Pressable
          style={[styles.sendBtn, (!inputText.trim() || isLoading || isRecording) && styles.sendBtnDisabled]}
          onPress={() => sendMessage(inputText)}
          disabled={!inputText.trim() || isLoading || isRecording}
        >
          <Ionicons name="send" size={18} color={!inputText.trim() || isLoading || isRecording ? "#6B7280" : ATHENA_NAVY} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ATHENA_BG,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: ATHENA_GOLD + "20",
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Pretendard-Medium",
    color: ATHENA_GOLD,
  },
  headerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: ATHENA_GOLD + "18",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  headerBadgeActive: {
    backgroundColor: ATHENA_GOLD + "30",
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "50",
  },
  headerBadgeText: {
    fontSize: 11,
    fontFamily: "Pretendard-Medium",
    color: ATHENA_GOLD,
  },
  content: {
    flex: 1,
  },
  welcomeContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ATHENA_GOLD,
  },
  welcomeIconWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: ATHENA_GOLD + "14",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: ATHENA_GOLD + "30",
    marginBottom: 8,
    overflow: "hidden",
  },
  welcomeAvatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  typingAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "40",
  },
  welcomeTitle: {
    fontSize: 24,
    fontFamily: "Pretendard-Medium",
    color: "#FFFFFF",
    textAlign: "center",
  },
  welcomeSubtitle: {
    fontSize: 15,
    fontFamily: "Pretendard-Regular",
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 22,
  },
  voiceHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ATHENA_GOLD + "10",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "20",
  },
  voiceHintText: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: ATHENA_GOLD,
  },
  quickActions: {
    width: "100%",
    gap: 10,
    marginTop: 16,
  },
  quickActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: ATHENA_NAVY,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "25",
  },
  quickActionText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: "#E5E7EB",
  },
  quickActionsInline: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  quickActionChip: {
    backgroundColor: ATHENA_GOLD + "14",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "20",
  },
  quickActionChipText: {
    fontSize: 12,
    fontFamily: "Pretendard-Medium",
    color: ATHENA_GOLD,
  },
  messagesList: {
    padding: 16,
    gap: 12,
  },
  typingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  typingText: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: "#9CA3AF",
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: ATHENA_GOLD + "15",
    backgroundColor: ATHENA_BG,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ATHENA_NAVY,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: ATHENA_GOLD + "40",
  },
  micBtnRecording: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  recordingIndicator: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ATHENA_NAVY,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#DC2626" + "40",
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#DC2626",
  },
  recordingText: {
    fontSize: 14,
    fontFamily: "Pretendard-Medium",
    color: "#F87171",
  },
  input: {
    flex: 1,
    backgroundColor: ATHENA_NAVY,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Pretendard-Regular",
    color: "#FFFFFF",
    maxHeight: 100,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "20",
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ATHENA_GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    backgroundColor: ATHENA_GOLD + "30",
  },
});

const msgStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  rowUser: {
    justifyContent: "flex-end",
  },
  rowAssistant: {
    justifyContent: "flex-start",
  },
  avatarImg: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "40",
  },
  bubble: {
    maxWidth: "75%",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: ATHENA_GOLD,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: ATHENA_NAVY,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: ATHENA_GOLD + "20",
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Pretendard-Regular",
    lineHeight: 22,
  },
  textUser: {
    color: ATHENA_NAVY,
  },
  textAssistant: {
    color: "#E5E7EB",
  },
  speakerBtn: {
    marginTop: 6,
    alignSelf: "flex-end",
    padding: 4,
  },
});
