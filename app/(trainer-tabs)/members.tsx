import { Ionicons } from "@/lib/icons";
import React, { useState } from "react";
import {
  StyleSheet, Text, View, ScrollView, Platform, Pressable, TextInput,
  Alert, Modal, KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navNavigate } from "@/src/navigation/navigationRef";
import { useQuery, useMutation } from "@tanstack/react-query";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import { AppHeader } from "@/components/AppHeader";
import { getQueryFn, apiRequest, queryClient } from "@/lib/query-client";

export default function TrainerMembersScreen() {
  const insets = useSafeAreaInsets();
  const [showModal, setShowModal] = useState(false);
  const [editingMember, setEditingMember] = useState<any>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: members = [] } = useQuery<any[]>({
    queryKey: ["/api/trainer/members"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/trainer/members", data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/members"] }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const res = await apiRequest("PUT", `/api/trainer/members/${id}`, data);
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/members"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trainer/members/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/trainer/members"] }),
  });

  const filteredMembers = (members || []).filter((m: any) =>
    !searchQuery || m.memberName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openCreate = () => {
    setEditingMember(null);
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormNotes("");
    setShowModal(true);
  };

  const openEdit = (member: any) => {
    setEditingMember(member);
    setFormName(member.memberName || "");
    setFormEmail(member.memberEmail || "");
    setFormPhone(member.memberPhone || "");
    setFormNotes(member.notes || "");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      Alert.alert("알림", "회원 이름을 입력해 주세요.");
      return;
    }
    const data = {
      memberName: formName.trim(),
      memberEmail: formEmail.trim() || null,
      memberPhone: formPhone.trim() || null,
      notes: formNotes.trim() || null,
    };
    try {
      if (editingMember) {
        await updateMutation.mutateAsync({ id: editingMember.id, ...data });
      } else {
        await createMutation.mutateAsync(data);
      }
      setShowModal(false);
    } catch (err) {
      Alert.alert("오류", "저장 중 오류가 발생했어요.");
    }
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert("삭제", `${name} 회원을 삭제할까요?`, [
      { text: "닫기", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutateAsync(id) },
    ]);
  };

  return (
    <View style={styles.container}>
      <AppHeader
        standalone
        extraRight={
          <Pressable style={styles.addBtn} onPress={openCreate} testID="add-member">
            <Ionicons name="person-add" size={18} color={Colors.white} />
          </Pressable>
        }
      />

      <View style={styles.searchWrapper}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="회원 검색..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 80 : insets.bottom + 80 }}
      >
        {filteredMembers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyText}>
              {searchQuery ? "검색 결과가 없어요" : "등록된 회원이 없어요"}
            </Text>
          </View>
        ) : (
          filteredMembers.map((member: any) => (
            <Pressable key={member.id} style={styles.memberCard} onPress={() => openEdit(member)} onLongPress={() => handleDelete(member.id, member.memberName)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{member.memberName?.charAt(0) || "?"}</Text>
              </View>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{member.memberName}</Text>
                {member.memberPhone ? <Text style={styles.memberDetail}>{member.memberPhone}</Text> : null}
                {member.memberEmail ? <Text style={styles.memberDetail}>{member.memberEmail}</Text> : null}
                {member.notes ? <Text style={styles.memberNote} numberOfLines={1}>{member.notes}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingMember ? "회원 수정" : "회원 등록"}</Text>
              <Pressable onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>이름 *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="회원 이름"
                placeholderTextColor={Colors.textMuted}
                value={formName}
                onChangeText={setFormName}
              />

              <Text style={styles.fieldLabel}>이메일</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="이메일"
                placeholderTextColor={Colors.textMuted}
                value={formEmail}
                onChangeText={setFormEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>연락처</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="연락처"
                placeholderTextColor={Colors.textMuted}
                value={formPhone}
                onChangeText={setFormPhone}
                keyboardType="phone-pad"
              />

              <Text style={styles.fieldLabel}>메모</Text>
              <TextInput
                style={[styles.modalInput, styles.modalTextarea]}
                placeholder="메모"
                placeholderTextColor={Colors.textMuted}
                value={formNotes}
                onChangeText={setFormNotes}
                multiline
              />

              <Pressable style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>{editingMember ? "수정" : "등록"}</Text>
              </Pressable>

              {editingMember && (
                <Pressable
                  style={styles.recoveryBtn}
                  onPress={() => {
                    setShowModal(false);
                    navNavigate("TrainerRecoverySchedules", {
                      memberId: editingMember.id,
                      memberName: editingMember.memberName,
                    });
                  }}
                >
                  <Ionicons name="leaf-outline" size={18} color={Colors.success} />
                  <Text style={styles.recoveryBtnText}>회복 스케줄 관리</Text>
                </Pressable>
              )}

              {editingMember && (
                <Pressable style={styles.deleteBtn} onPress={() => { setShowModal(false); handleDelete(editingMember.id, editingMember.memberName); }}>
                  <Text style={styles.deleteBtnText}>회원 삭제</Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 12 },
  title: { fontSize: 22, fontFamily: "Pretendard-Medium", color: Colors.text },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  searchWrapper: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginHorizontal: 20, marginBottom: 12, paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 14, padding: 32, alignItems: "center", gap: 8,
    marginHorizontal: 20, ...iosShadow,
  },
  emptyText: { fontSize: 13, fontFamily: "Pretendard-Regular", color: Colors.textMuted },
  memberCard: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14,
    flexDirection: "row", alignItems: "center", gap: 12,
    marginHorizontal: 20, marginBottom: 8, ...iosShadow,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.white },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontFamily: "Pretendard-SemiBold", color: Colors.text },
  memberDetail: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textSecondary, marginTop: 1 },
  memberNote: { fontSize: 12, fontFamily: "Pretendard-Regular", color: Colors.textMuted, marginTop: 2 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalContent: { backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "80%" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  modalTitle: { fontSize: 17, fontFamily: "Pretendard-Medium", color: Colors.text },
  modalBody: { padding: 16 },
  fieldLabel: { fontSize: 13, fontFamily: "Pretendard-SemiBold", color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  modalInput: {
    backgroundColor: Colors.inputBg, borderRadius: 10, borderWidth: 1, borderColor: Colors.inputBorder,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Pretendard-Regular", color: Colors.text,
  },
  modalTextarea: { minHeight: 60, textAlignVertical: "top" },
  saveBtn: { backgroundColor: Colors.primaryLight, borderRadius: 12, height: 46, alignItems: "center", justifyContent: "center", marginTop: 20 },
  saveBtnText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.white },
  recoveryBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    borderRadius: 12, height: 46, marginTop: 10,
    backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: Colors.success,
  },
  recoveryBtnText: { fontSize: 14, fontFamily: "Pretendard-SemiBold", color: Colors.success },
  deleteBtn: { alignItems: "center", paddingVertical: 12, marginBottom: 20 },
  deleteBtnText: { fontSize: 14, fontFamily: "Pretendard-Medium", color: Colors.danger },
});
