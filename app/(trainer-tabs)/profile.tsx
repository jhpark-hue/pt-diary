import { Ionicons } from "@/lib/icons";
import React, { useState, useEffect } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, KeyboardAvoidingView, Image, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "@/lib/image-picker";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { useTrainerAuth } from "@/lib/trainer-auth-context";

export default function TrainerProfileScreen() {
  const insets = useSafeAreaInsets();
  const { trainer, updateProfile, logout } = useTrainerAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(trainer?.name || "");
  const [phone, setPhone] = useState(trainer?.phone || "");
  const [bio, setBio] = useState(trainer?.bio || "");
  const [specialties, setSpecialties] = useState(trainer?.specialties || "");
  const [career, setCareer] = useState(trainer?.career || "");
  const [certifications, setCertifications] = useState(trainer?.certifications || "");
  const [philosophy, setPhilosophy] = useState(trainer?.philosophy || "");
  const [saving, setSaving] = useState(false);
  const [photoSaving, setPhotoSaving] = useState(false);

  useEffect(() => {
    if (trainer) {
      setName(trainer.name || "");
      setPhone(trainer.phone || "");
      setBio(trainer.bio || "");
      setSpecialties(trainer.specialties || "");
      setCareer(trainer.career || "");
      setCertifications(trainer.certifications || "");
      setPhilosophy(trainer.philosophy || "");
    }
  }, [trainer]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("알림", "이름을 입력해 주세요.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        bio: bio.trim() || null,
        specialties: specialties.trim() || null,
        career: career.trim() || null,
        certifications: certifications.trim() || null,
        philosophy: philosophy.trim() || null,
      });
      setEditing(false);
      Alert.alert("완료", "프로필이 수정되었습니다.");
    } catch (err) {
      Alert.alert("오류", "저장 중 오류가 발생했어요.");
    } finally {
      setSaving(false);
    }
  };

  const pickPhoto = async (type: "profile" | "fullBody") => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
      allowsEditing: true,
      aspect: type === "profile" ? [1, 1] : [3, 4],
    });

    if (result.canceled || !result.assets[0]?.base64) return;

    const base64Data = `data:image/jpeg;base64,${result.assets[0].base64}`;
    setPhotoSaving(true);
    try {
      if (type === "profile") {
        await updateProfile({ profilePhoto: base64Data });
      } else {
        await updateProfile({ fullBodyPhoto: base64Data });
      }
    } catch (err) {
      Alert.alert("오류", "사진 저장 중 오류가 발생했어요.");
    }
    setPhotoSaving(false);
  };

  const takePhoto = async (type: "profile" | "fullBody") => {
    if (Platform.OS === "web") {
      return pickPhoto(type);
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("권한 필요", "카메라 권한을 허용해 주세요.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
      allowsEditing: true,
      aspect: type === "profile" ? [1, 1] : [3, 4],
    });
    if (result.canceled || !result.assets[0]?.base64) return;

    const base64Data = `data:image/jpeg;base64,${result.assets[0].base64}`;
    setPhotoSaving(true);
    try {
      if (type === "profile") {
        await updateProfile({ profilePhoto: base64Data });
      } else {
        await updateProfile({ fullBodyPhoto: base64Data });
      }
    } catch (err) {
      Alert.alert("오류", "사진 저장 중 오류가 발생했어요.");
    }
    setPhotoSaving(false);
  };

  const showPhotoOptions = (type: "profile" | "fullBody") => {
    if (Platform.OS === "web") {
      pickPhoto(type);
      return;
    }
    Alert.alert(
      type === "profile" ? "얼굴 사진" : "전신 사진",
      "사진을 선택하세요",
      [
        { text: "카메라", onPress: () => takePhoto(type) },
        { text: "갤러리", onPress: () => pickPhoto(type) },
        { text: "닫기", style: "cancel" },
      ],
    );
  };

  const handleLogout = async () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm("로그아웃 할까요?");
      if (confirmed) {
        await logout();
      }
    } else {
      Alert.alert("로그아웃", "로그아웃 할까요?", [
        { text: "닫기", style: "cancel" },
        { text: "로그아웃", style: "destructive", onPress: () => logout() },
      ]);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <AppHeader
        standalone
        extraRight={
          !editing ? (
            <Pressable style={styles.editBtn} onPress={() => setEditing(true)} testID="edit-profile">
              <Ionicons name="create-outline" size={18} color={Colors.primaryLight} />
              <Text style={styles.editBtnText}>수정</Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80,
        }}
        keyboardShouldPersistTaps="handled"
      >

        <View style={styles.profileCard}>
          {photoSaving && (
            <View style={styles.photoSavingBanner}>
              <ActivityIndicator size="small" color={Colors.accent} />
              <Text style={styles.photoSavingText}>사진 저장 중...</Text>
            </View>
          )}

          <View style={styles.photosRow}>
            <View style={styles.photoColumn}>
              <Pressable style={styles.profilePhotoBox} onPress={() => showPhotoOptions("profile")}>
                {trainer?.profilePhoto ? (
                  <Image source={{ uri: trainer.profilePhoto }} style={styles.profilePhotoImg} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="person" size={28} color={Colors.textMuted} />
                  </View>
                )}
                <View style={styles.cameraOverlay}>
                  <Ionicons name="camera" size={12} color={Colors.white} />
                </View>
              </Pressable>
              <Text style={styles.photoLabel}>얼굴 사진</Text>
            </View>

            <View style={styles.photoColumn}>
              <Pressable style={styles.fullBodyPhotoBox} onPress={() => showPhotoOptions("fullBody")}>
                {trainer?.fullBodyPhoto ? (
                  <Image source={{ uri: trainer.fullBodyPhoto }} style={styles.fullBodyPhotoImg} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="body" size={28} color={Colors.textMuted} />
                  </View>
                )}
                <View style={styles.cameraOverlay}>
                  <Ionicons name="camera" size={12} color={Colors.white} />
                </View>
              </Pressable>
              <Text style={styles.photoLabel}>전신 사진</Text>
            </View>
          </View>

          <Text style={styles.profileName}>{trainer?.name}</Text>
          <Text style={styles.profileEmail}>{trainer?.email}</Text>
          <Text style={styles.photoHint}>사진을 탭하여 변경할 수 있습니다</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.fieldLabel}>이름</Text>
          {editing ? (
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="이름"
              placeholderTextColor={Colors.textMuted}
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.name || "-"}</Text>
          )}

          <Text style={styles.fieldLabel}>연락처</Text>
          {editing ? (
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="연락처"
              placeholderTextColor={Colors.textMuted}
              keyboardType="phone-pad"
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.phone || "-"}</Text>
          )}

          <Text style={styles.fieldLabel}>전문 분야</Text>
          {editing ? (
            <TextInput
              style={styles.input}
              value={specialties}
              onChangeText={setSpecialties}
              placeholder="예: 웨이트, 필라테스, 기능성 트레이닝"
              placeholderTextColor={Colors.textMuted}
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.specialties || "-"}</Text>
          )}

          <Text style={styles.fieldLabel}>자기소개</Text>
          {editing ? (
            <TextInput
              style={[styles.input, styles.textarea]}
              value={bio}
              onChangeText={setBio}
              placeholder="간단한 자기소개"
              placeholderTextColor={Colors.textMuted}
              multiline
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.bio || "-"}</Text>
          )}

          <Text style={styles.fieldLabel}>경력사항</Text>
          {editing ? (
            <TextInput
              style={[styles.input, styles.textareaLarge]}
              value={career}
              onChangeText={setCareer}
              placeholder="경력사항을 입력해 주세요"
              placeholderTextColor={Colors.textMuted}
              multiline
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.career || "-"}</Text>
          )}

          <Text style={styles.fieldLabel}>자격사항</Text>
          {editing ? (
            <TextInput
              style={[styles.input, styles.textareaLarge]}
              value={certifications}
              onChangeText={setCertifications}
              placeholder="자격사항을 입력해 주세요"
              placeholderTextColor={Colors.textMuted}
              multiline
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.certifications || "-"}</Text>
          )}

          <Text style={styles.fieldLabel}>트레이닝 철학</Text>
          {editing ? (
            <TextInput
              style={[styles.input, styles.textareaLarge]}
              value={philosophy}
              onChangeText={setPhilosophy}
              placeholder="트레이닝에 대한 철학이나 신념을 작성해 주세요. AI 아테나가 회원 상담 시 참고합니다."
              placeholderTextColor={Colors.textMuted}
              multiline
            />
          ) : (
            <Text style={styles.fieldValue}>{trainer?.philosophy || "-"}</Text>
          )}
        </View>

        {editing && (
          <View style={styles.btnRow}>
            <Pressable style={styles.cancelBtn} onPress={() => setEditing(false)}>
              <Text style={styles.cancelBtnText}>취소</Text>
            </Pressable>
            <Pressable style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
              <Text style={styles.saveBtnText}>{saving ? "저장 중..." : "저장"}</Text>
            </Pressable>
          </View>
        )}

        <Pressable style={styles.logoutBtn} onPress={handleLogout} testID="trainer-logout">
          <Ionicons name="log-out-outline" size={18} color={Colors.danger} />
          <Text style={styles.logoutBtnText}>로그아웃</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 12 },
  title: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: "#EEF2FF" },
  editBtnText: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.primaryLight },
  profileCard: {
    alignItems: "center", paddingVertical: 20, marginHorizontal: 20, marginBottom: 16,
    backgroundColor: Colors.card, borderRadius: 16,
    ...iosShadow,
  },
  photoSavingBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    backgroundColor: Colors.accent + "14", marginBottom: 12,
  },
  photoSavingText: { fontSize: 12, fontFamily: "Pretendard-Medium", color: Colors.accent },
  photosRow: {
    flexDirection: "row", gap: 24, marginBottom: 16, justifyContent: "center",
  },
  photoColumn: { alignItems: "center", gap: 6 },
  profilePhotoBox: {
    width: 80, height: 80, borderRadius: 40, overflow: "hidden",
    backgroundColor: Colors.inputBg, borderWidth: 2, borderColor: Colors.primaryLight,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  profilePhotoImg: { width: "100%", height: "100%" },
  fullBodyPhotoBox: {
    width: 72, height: 96, borderRadius: 14, overflow: "hidden",
    backgroundColor: Colors.inputBg, borderWidth: 2, borderColor: Colors.primaryLight,
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  fullBodyPhotoImg: { width: "100%", height: "100%" },
  photoPlaceholder: {
    flex: 1, alignItems: "center", justifyContent: "center",
  },
  cameraOverlay: {
    position: "absolute", bottom: 0, right: 0,
    backgroundColor: Colors.primaryLight, borderRadius: 10,
    width: 20, height: 20, alignItems: "center", justifyContent: "center",
  },
  photoLabel: { fontSize: 11, fontFamily: "Pretendard-Medium", color: Colors.textSecondary },
  profileName: { fontSize: 20, fontFamily: "Pretendard-Medium", color: Colors.text },
  profileEmail: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 2 },
  photoHint: { fontSize: 11, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 8 },
  section: {
    marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 14,
    padding: 16,
    ...iosShadow,
  },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginTop: 12, marginBottom: 6 },
  fieldValue: { fontSize: 15, fontFamily: "Pretendard-Regular", color: Colors.text, paddingVertical: 4 },
  input: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  textarea: { minHeight: 80, textAlignVertical: "top" },
  textareaLarge: { minHeight: 120, textAlignVertical: "top" },
  btnRow: { flexDirection: "row", gap: 12, marginHorizontal: 20, marginTop: 16 },
  cancelBtn: { flex: 1, borderRadius: 12, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: Colors.inputBg, borderWidth: 1, borderColor: Colors.inputBorder },
  cancelBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary },
  saveBtn: { flex: 2, borderRadius: 12, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: Colors.primaryLight },
  saveBtnText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.white },
  logoutBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    marginHorizontal: 20, marginTop: 24, paddingVertical: 14,
    backgroundColor: Colors.card, borderRadius: 12,
    ...iosShadow,
  },
  logoutBtnText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.danger },
});
