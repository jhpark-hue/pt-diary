import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { CommonActions } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import Colors from "@/constants/colors";
import { useTrainerAuth } from "@/lib/trainer-auth-context";

export default function TrainerSignupScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { register } = useTrainerAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert("알림", "이름, 이메일, 비밀번호를 입력해 주세요.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("알림", "비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("알림", "비밀번호가 일치하지 않아요.");
      return;
    }
    setLoading(true);
    try {
      const message = await register(email.trim(), password, name.trim(), phone.trim() || undefined);
      Alert.alert("가입 신청 완료", message, [
        { text: "확인", onPress: () => navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: "TrainerLogin" }] })) },
      ]);
    } catch (err: any) {
      let msg = "가입 중 오류가 발생했어요.";
      if (err.message?.includes("409")) msg = "이미 가입된 이메일입니다.";
      Alert.alert("가입 실패", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: Platform.OS === "web" ? 67 : insets.top + 16,
            paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 12,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoArea}>
          <View style={styles.logoCircle}>
            <Ionicons name="fitness" size={28} color={Colors.white} />
          </View>
          <Text style={styles.appTitle}>트레이너 가입 신청</Text>
          <Text style={styles.appSubtitle}>관리자 승인 후 이용 가능합니다</Text>
        </View>

        <View style={styles.formSection}>
          <View style={styles.inputWrapper}>
            <Ionicons name="person-outline" size={17} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="이름 *"
              placeholderTextColor={Colors.textMuted}
              value={name}
              onChangeText={setName}
              testID="trainer-signup-name"
            />
          </View>

          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={17} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="이메일 *"
              placeholderTextColor={Colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              testID="trainer-signup-email"
            />
          </View>

          <View style={styles.inputWrapper}>
            <Ionicons name="call-outline" size={17} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="연락처 (선택)"
              placeholderTextColor={Colors.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              testID="trainer-signup-phone"
            />
          </View>

          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={17} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="비밀번호 (6자 이상) *"
              placeholderTextColor={Colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              testID="trainer-signup-password"
            />
            <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={Colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.inputWrapper}>
            <Ionicons name="shield-checkmark-outline" size={17} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="비밀번호 확인 *"
              placeholderTextColor={Colors.textMuted}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
              testID="trainer-signup-confirm"
            />
          </View>

          <Pressable
            style={[styles.registerBtn, loading && styles.registerBtnDisabled]}
            onPress={handleRegister}
            disabled={loading}
            testID="trainer-signup-submit"
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.registerBtnText}>가입 신청하기</Text>
            )}
          </Pressable>
        </View>

        <Pressable onPress={() => navGoBack()} style={styles.backLink} testID="go-trainer-login">
          <Ionicons name="arrow-back" size={16} color={Colors.textSecondary} />
          <Text style={styles.backLinkText}>로그인으로 돌아가기</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 20,
  },
  logoArea: {
    alignItems: "center",
    gap: 4,
  },
  logoCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  appTitle: {
    fontSize: 22,
    fontFamily: "Pretendard-Medium",
    color: Colors.primaryLight,
  },
  appSubtitle: {
    fontSize: 13,
    fontFamily: "Pretendard-Regular",
    color: Colors.textSecondary,
  },
  formSection: {
    gap: 10,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    height: 44,
    fontSize: 14,
    fontFamily: "Pretendard-Regular",
    color: Colors.text,
  },
  eyeBtn: {
    padding: 4,
  },
  registerBtn: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  registerBtnDisabled: {
    opacity: 0.6,
  },
  registerBtnText: {
    fontSize: 15,
    fontFamily: "Pretendard-Medium",
    color: Colors.white,
  },
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
  },
  backLinkText: {
    fontSize: 13,
    fontFamily: "Pretendard-Medium",
    color: Colors.textSecondary,
  },
});
