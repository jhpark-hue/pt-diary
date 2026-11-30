import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import ParallaxBackground from "@/components/ParallaxBackground";
import {
  StyleSheet, Text, View, Pressable, Platform, ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { navGoBack } from "@/src/navigation/navigationRef";
import { WebView } from "react-native-webview";
import Colors from "@/constants/colors";
import * as LikeStore from "@/lib/exerciseLikeStore";

function getYouTubeEmbedUrl(url: string): string {
  let videoId = "";
  const watchMatch = url.match(/[?&]v=([^&]+)/);
  const shortMatch = url.match(/youtu\.be\/([^?]+)/);
  const embedMatch = url.match(/\/embed\/([^?]+)/);
  if (watchMatch) videoId = watchMatch[1];
  else if (shortMatch) videoId = shortMatch[1];
  else if (embedMatch) videoId = embedMatch[1];
  else return url;
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
}

export default function ExerciseVideoViewerScreen() {
  const insets = useSafeAreaInsets();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const { routineId, initialLikes, name, videoUrl, description, targetMuscles, equipmentType } = ((useRoute<any>().params ?? {}) as any);

  useEffect(() => {
    if (!routineId) return;
    LikeStore.initCount(routineId, Number(initialLikes ?? 0));
    setLiked(LikeStore.isLiked(routineId));
    setLikeCount(LikeStore.getCount(routineId));
  }, [routineId, initialLikes]);

  useEffect(() => {
    if (!routineId) return;
    const unsubscribe = LikeStore.subscribe(() => {
      setLiked(LikeStore.isLiked(routineId));
      setLikeCount(LikeStore.getCount(routineId));
    });
    return () => {
      unsubscribe();
    };
  }, [routineId]);

  const embedUrl = getYouTubeEmbedUrl(videoUrl || "");
  const topOffset = Platform.OS === "web" ? 115 : insets.top + 48;

  return (
    <View style={[styles.container, { paddingTop: topOffset }]}>
      <ParallaxBackground />

      <View style={styles.videoContainer}>
        {Platform.OS === "web" ? (
          <iframe
            src={embedUrl}
            style={{ width: "100%", height: "100%", border: "none" } as any}
            allowFullScreen
            allow="autoplay; encrypted-media"
          />
        ) : (
          <WebView
            source={{ uri: embedUrl }}
            style={styles.webview}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
          />
        )}
      </View>

      <ScrollView
        style={styles.infoSection}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 20 : insets.bottom + 20 }}
      >
        <View style={styles.titleRow}>
          <Text style={styles.exerciseName}>{name}</Text>
          <Pressable
            onPress={() => { if (routineId) LikeStore.toggle(routineId); }}
            hitSlop={8}
            style={styles.likeBtn}
          >
            <Ionicons
              name={liked ? "heart" : "heart-outline"}
              size={24}
              color={liked ? "#FF3B30" : Colors.textSecondary}
            />
            {likeCount > 0 && (
              <Text style={styles.likeCount}>{likeCount}</Text>
            )}
          </Pressable>
        </View>

        {equipmentType && (
          <View style={styles.metaRow}>
            <View style={styles.metaBadge}>
              <Ionicons name="barbell" size={14} color={Colors.primaryLight} />
              <Text style={styles.metaBadgeText}>{equipmentType}</Text>
            </View>
          </View>
        )}

        {targetMuscles && (
          <View style={styles.infoBlock}>
            <Ionicons name="body" size={16} color={Colors.info} />
            <View style={styles.infoBlockContent}>
              <Text style={styles.infoLabel}>타겟 근육</Text>
              <Text style={styles.infoText}>{targetMuscles}</Text>
            </View>
          </View>
        )}

        {description && (
          <View style={styles.infoBlock}>
            <Ionicons name="document-text" size={16} color={Colors.accent} />
            <View style={styles.infoBlockContent}>
              <Text style={styles.infoLabel}>운동 설명</Text>
              <Text style={styles.infoText}>{description}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  overlay: {
    position: "absolute",
    left: 0, right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    zIndex: 10,
  },
  overlayBtn: {
    width: 36, height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center", justifyContent: "center",
  },

  videoContainer: {
    width: "100%", aspectRatio: 16 / 9,
    backgroundColor: "#000",
  },
  webview: { flex: 1 },

  infoSection: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  exerciseName: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text, flex: 1 },
  likeBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 4, paddingVertical: 8 },
  likeCount: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },

  metaRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  metaBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
    backgroundColor: "#EEF2FF",
  },
  metaBadgeText: { fontSize: 13, fontFamily: "Pretendard-Medium", color: Colors.primaryLight },

  infoBlock: {
    flexDirection: "row", gap: 10, marginTop: 16,
    backgroundColor: Colors.card, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.cardBorder,
  },
  infoBlockContent: { flex: 1 },
  infoLabel: { fontSize: 12, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 4 },
  infoText: { fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text, lineHeight: 22 },
});
