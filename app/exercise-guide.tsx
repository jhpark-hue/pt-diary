import { Ionicons, MaterialCommunityIcons } from "@/lib/icons";
import React, { useState, useCallback, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  Alert,
  Modal,
} from "react-native";
import { Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { navNavigate } from "@/src/navigation/navigationRef";
import Colors, { iosShadow, iosShadowLight } from "@/constants/colors";
import * as LikeStore from "@/lib/exerciseLikeStore";
import { GLOBAL_TAB_BAR_CONTENT_H } from "@/components/GlobalTabBar";
import { APP_HEADER_H } from "@/components/AppHeader";

const IMG_CAMERA   = require("@/assets/icons/camera.png");
const IMG_GALLERY  = require("@/assets/icons/gallery.png");
const IMG_CHEST    = require("@/assets/icons/body_chest.png");
const IMG_BACK     = require("@/assets/icons/body_back.png");
const IMG_SHOULDER = require("@/assets/icons/body_shoulder.png");
const IMG_ARM      = require("@/assets/icons/body_arm.png");
const IMG_LEGS     = require("@/assets/icons/body_legs.png");
const IMG_CORE     = require("@/assets/icons/body_core.png");
const IMG_HEART    = require("@/assets/icons/heart.png");

const isWeb = Platform.OS === ("web" as string);

/* ─────────────────────────── 데이터 ─────────────────────────── */

interface Routine {
  id: string;
  title: string;
  bodyPart: string;
  equipment: string;
  equipmentTypes: string[];
  duration: string;
  likes: number;
  videoUrl: string;
  description: string;
}

/* 기구별 루틴 (기구별 탭 전용) */
const EQUIP_ROUTINES: Routine[] = [
  {
    id: "e1", title: "렛풀다운", bodyPart: "등, 팔",
    equipment: "랫풀다운 머신", equipmentTypes: ["머신"],
    duration: "12:30", likes: 0,
    videoUrl: "https://www.youtube.com/embed/CAwf7n6Luuc",
    description: "넓은 등을 만드는 랫풀다운 정확한 자세와 호흡법.",
  },
  {
    id: "e2", title: "레그프레스", bodyPart: "하체",
    equipment: "레그프레스 머신", equipmentTypes: ["머신"],
    duration: "15:00", likes: 0,
    videoUrl: "https://www.youtube.com/embed/IZxyjW7MPJQ",
    description: "레그프레스 머신을 활용한 하체 근력 강화 운동.",
  },
  {
    id: "e3", title: "벤치프레스", bodyPart: "가슴, 팔",
    equipment: "바벨, 벤치", equipmentTypes: ["바벨"],
    duration: "10:45", likes: 2,
    videoUrl: "https://www.youtube.com/embed/rT7DgCr-3pg",
    description: "플랫 벤치프레스로 가슴과 삼두근을 효과적으로 강화합니다.",
  },
  {
    id: "e4", title: "러닝머신(트레드밀)", bodyPart: "하체",
    equipment: "트레드밀", equipmentTypes: ["머신"],
    duration: "18:20", likes: 0,
    videoUrl: "https://www.youtube.com/embed/aclHkVaku9U",
    description: "트레드밀을 활용한 유산소 인터벌 트레이닝.",
  },
  {
    id: "e5", title: "케이블 크로스오버", bodyPart: "가슴",
    equipment: "케이블 머신", equipmentTypes: ["케이블"],
    duration: "12:30", likes: 0,
    videoUrl: "https://www.youtube.com/embed/kwG2ipFRgFo",
    description: "케이블 크로스오버로 가슴 안쪽을 집중 자극합니다.",
  },
  {
    id: "e6", title: "스미스 머신", bodyPart: "전신",
    equipment: "스미스 머신", equipmentTypes: ["머신"],
    duration: "12:30", likes: 0,
    videoUrl: "https://www.youtube.com/embed/op9kVnSso6Q",
    description: "스미스 머신을 활용한 다양한 복합 운동 루틴.",
  },
  {
    id: "e7", title: "덤벨 숄더프레스", bodyPart: "어깨",
    equipment: "덤벨", equipmentTypes: ["덤벨"],
    duration: "09:00", likes: 1,
    videoUrl: "https://www.youtube.com/embed/qEwKCR5JCog",
    description: "덤벨로 삼각근 전체를 균형 있게 발달시킵니다.",
  },
  {
    id: "e8", title: "바벨 스쿼트", bodyPart: "하체",
    equipment: "바벨", equipmentTypes: ["바벨"],
    duration: "14:00", likes: 4,
    videoUrl: "https://www.youtube.com/embed/IZxyjW7MPJQ",
    description: "바벨 백스쿼트의 정확한 자세와 안전한 호흡법.",
  },
];

const ROUTINES: Routine[] = [
  {
    id: "r1", title: "가슴 상부 집중 루틴", bodyPart: "가슴",
    equipment: "벤치, 케이블", equipmentTypes: ["케이블", "바벨"],
    duration: "12:30", likes: 3,
    videoUrl: "https://www.youtube.com/embed/rT7DgCr-3pg",
    description: "인클라인 벤치프레스와 케이블 플라이를 활용한 가슴 상부 강화 루틴입니다.",
  },
  {
    id: "r2", title: "등 넓이 만들기", bodyPart: "등",
    equipment: "랫풀다운 머신", equipmentTypes: ["머신"],
    duration: "15:00", likes: 0,
    videoUrl: "https://www.youtube.com/embed/CAwf7n6Luuc",
    description: "랫풀다운과 풀업 변형을 통한 등 넓이 확장 프로그램입니다.",
  },
  {
    id: "r3", title: "3D 어깨 만들기", bodyPart: "어깨",
    equipment: "덤벨", equipmentTypes: ["덤벨"],
    duration: "10:45", likes: 0,
    videoUrl: "https://www.youtube.com/embed/qEwKCR5JCog",
    description: "전면, 측면, 후면 삼각근을 균형있게 발달시키는 루틴입니다.",
  },
  {
    id: "r4", title: "하체 집중 루틴", bodyPart: "하체",
    equipment: "레그프레스 머신", equipmentTypes: ["머신"],
    duration: "18:20", likes: 6,
    videoUrl: "https://www.youtube.com/embed/IZxyjW7MPJQ",
    description: "스쿼트, 레그프레스, 레그컬을 활용한 종합 하체 운동입니다.",
  },
  {
    id: "r5", title: "코어 강화 프로그램", bodyPart: "복근",
    equipment: "맨몸", equipmentTypes: ["맨몸"],
    duration: "12:30", likes: 0,
    videoUrl: "https://www.youtube.com/embed/DHD1-2P94DI",
    description: "복직근, 복사근, 하복부를 모두 자극하는 코어 루틴입니다.",
  },
  {
    id: "r6", title: "팔 펌핑 루틴", bodyPart: "팔",
    equipment: "케이블, 덤벨", equipmentTypes: ["케이블", "덤벨"],
    duration: "11:15", likes: 2,
    videoUrl: "https://www.youtube.com/embed/kwG2ipFRgFo",
    description: "이두근과 삼두근을 슈퍼세트로 자극하는 팔 운동입니다.",
  },
  {
    id: "r7", title: "데드리프트 완벽 가이드", bodyPart: "등",
    equipment: "바벨", equipmentTypes: ["바벨"],
    duration: "14:00", likes: 4,
    videoUrl: "https://www.youtube.com/embed/op9kVnSso6Q",
    description: "컨벤셔널과 루마니안 데드리프트의 정확한 자세와 호흡법을 배웁니다.",
  },
  {
    id: "r8", title: "어깨 전면부 집중", bodyPart: "어깨",
    equipment: "바벨", equipmentTypes: ["바벨"],
    duration: "09:00", likes: 1,
    videoUrl: "https://www.youtube.com/embed/B-aVuyhvLHU",
    description: "전면 삼각근을 타겟으로 한 오버헤드 프레스 루틴입니다.",
  },
  {
    id: "r9", title: "하체 근지구력 강화", bodyPart: "하체",
    equipment: "맨몸", equipmentTypes: ["맨몸"],
    duration: "22:00", likes: 5,
    videoUrl: "https://www.youtube.com/embed/aclHkVaku9U",
    description: "맨몸 스쿼트와 런지로 구성된 하체 지구력 강화 프로그램입니다.",
  },
  {
    id: "r10", title: "전신 덤벨 서킷", bodyPart: "전체",
    equipment: "덤벨", equipmentTypes: ["덤벨"],
    duration: "20:00", likes: 8,
    videoUrl: "https://www.youtube.com/embed/vc1E5CfRfos",
    description: "덤벨만으로 전신을 자극하는 서킷 트레이닝입니다.",
  },
  {
    id: "r11", title: "가슴 근력 강화", bodyPart: "가슴",
    equipment: "바벨", equipmentTypes: ["바벨"],
    duration: "16:00", likes: 2,
    videoUrl: "https://www.youtube.com/embed/rT7DgCr-3pg",
    description: "플랫 벤치프레스 위주의 가슴 근력 향상 루틴입니다.",
  },
  {
    id: "r12", title: "복근 완성 루틴", bodyPart: "복근",
    equipment: "맨몸", equipmentTypes: ["맨몸"],
    duration: "08:30", likes: 7,
    videoUrl: "https://www.youtube.com/embed/DHD1-2P94DI",
    description: "크런치, 레그레이즈, 플랭크로 완성하는 복근 루틴입니다.",
  },
];

/* 부위별 필터 */
const BODY_PARTS: { key: string; label: string; image: any | null; imgSize?: number }[] = [
  { key: "전체", label: "전체", image: null },
  { key: "가슴", label: "가슴", image: IMG_CHEST },
  { key: "등",   label: "등",   image: IMG_BACK },
  { key: "어깨", label: "어깨", image: IMG_SHOULDER },
  { key: "팔",   label: "팔",   image: IMG_ARM },
  { key: "하체", label: "하체", image: IMG_LEGS, imgSize: 60 },
  { key: "복근", label: "복근", image: IMG_CORE },
];

/* 기구별 필터 */
const EQUIPMENT_TYPES = [
  { key: "전체", label: "전체", icon: "apps-outline" as const, iconFamily: "ionicons" as const },
  { key: "맨몸", label: "맨몸", icon: "walk-outline" as const, iconFamily: "ionicons" as const },
  { key: "바벨", label: "바벨", icon: "barbell-outline" as const, iconFamily: "ionicons" as const },
  { key: "덤벨", label: "덤벨", icon: "dumbbell" as const, iconFamily: "material" as const },
  { key: "케이블", label: "케이블", icon: "cable-data" as const, iconFamily: "material" as const },
  { key: "머신", label: "머신", icon: "engine-outline" as const, iconFamily: "material" as const },
];

/* ─────────────────────────── 서브 컴포넌트 ─────────────────────────── */

function FilterIcon({ icon, iconFamily, size = 24, color }: {
  icon: string; iconFamily: "ionicons" | "material"; size?: number; color: string;
}) {
  if (iconFamily === "material") {
    return <MaterialCommunityIcons name={icon as any} size={size} color={color} />;
  }
  return <Ionicons name={icon as any} size={size} color={color} />;
}

function SegmentTab({
  options, selected, onChange,
}: { options: string[]; selected: string; onChange: (v: string) => void }) {
  return (
    <View style={seg.container}>
      {options.map((opt) => (
        <Pressable
          key={opt}
          style={[seg.tab, selected === opt && seg.tabActive]}
          onPress={() => onChange(opt)}
        >
          <Text style={[seg.text, selected === opt && seg.textActive]}>{opt}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const seg = StyleSheet.create({
  container: {
    flexDirection: "row", backgroundColor: "#EAEAEA",
    borderRadius: 12, padding: 4, marginHorizontal: 16, marginVertical: 12,
  },
  tab: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 10 },
  tabActive: {
    backgroundColor: "#FFFFFF",
    ...iosShadowLight,
  },
  text: { fontSize: 15, fontFamily: "Pretendard-Medium", color: "#8E8E8E" },
  textActive: { color: Colors.text, fontFamily: "Pretendard-SemiBold" },
});

type FilterItem =
  | { key: string; label: string; image: any | null }
  | { key: string; label: string; icon: string; iconFamily: "ionicons" | "material" };

function FilterRow({
  items, selected, onChange,
}: {
  items: FilterItem[];
  selected: string;
  onChange: (key: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={fr.scroll}
    >
      {items.map((item) => {
        const active = selected === item.key;
        const hasImage = "image" in item;
        return (
          <Pressable key={item.key} style={fr.item} onPress={() => onChange(item.key)}>
            <View style={[fr.iconWrap, active && fr.iconWrapActive]}>
              {item.key === "전체" ? (
                <Text style={[fr.allText, active && fr.allTextActive]}>All</Text>
              ) : hasImage ? (
                <Image
                  source={(item as any).image}
                  style={[(item as any).imgSize ? { width: (item as any).imgSize, height: (item as any).imgSize } : fr.bodyImg]}
                  resizeMode="contain"
                />
              ) : (
                <FilterIcon
                  icon={(item as any).icon}
                  iconFamily={(item as any).iconFamily}
                  size={24}
                  color={active ? Colors.accent : "#B0B0B0"}
                />
              )}
            </View>
            <Text style={[fr.label, active && fr.labelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const fr = StyleSheet.create({
  scroll: { paddingHorizontal: 16, gap: 10 },
  item: { alignItems: "center", width: 52, gap: 6 },
  iconWrap: {
    width: 44, height: 44, borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "transparent",
  },
  iconWrapActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accent + "12",
  },
  bodyImg: { width: 40, height: 40 },
  label: { fontSize: 11, fontFamily: "Pretendard-Regular", color: "#8E8E8E" },
  labelActive: { color: Colors.accent, fontFamily: "Pretendard-SemiBold" },
  allText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: "#B0B0B0" },
  allTextActive: { color: Colors.accent },
});

function RoutineCard({
  item, onLike, isFirst, isLast, isEquipTab,
}: { item: Routine & { liked: boolean }; onLike: (id: string) => void; isFirst: boolean; isLast: boolean; isEquipTab?: boolean }) {
  return (
    <Pressable
      style={[rc.card, isFirst && rc.cardFirst, isLast && rc.cardLast]}
      onPress={() => {
        navNavigate("ExerciseVideoViewer", { routineId: item.id, initialLikes: String(item.likes ?? 0), videoUrl: item.videoUrl, name: item.title, description: item.description, targetMuscles: "", equipmentType: "" });
      }}
    >
      <View style={rc.left}>
        {!isEquipTab && (
          <View style={rc.titleRow}>
            <View style={rc.badge}>
              <Text style={rc.badgeText}>{item.bodyPart}</Text>
            </View>
            <Text style={rc.title} numberOfLines={1}>{item.title}</Text>
          </View>
        )}
        {isEquipTab && (
          <Text style={rc.title} numberOfLines={1}>{item.title}</Text>
        )}
        <View style={rc.metaRow}>
          <Text style={rc.meta}>
            {isEquipTab ? `${item.bodyPart} · ${item.duration}` : `${item.equipment} · ${item.duration}`}
          </Text>
          {item.likes > 0 && (
            <Pressable style={rc.likeBtn} onPress={() => onLike(item.id)} hitSlop={8}>
              <Image source={IMG_HEART} style={rc.heartImg} resizeMode="contain" />
              <Text style={rc.likeCount}>{item.likes}</Text>
            </Pressable>
          )}
        </View>
      </View>
      {!isLast && <View style={rc.divider} />}
    </Pressable>
  );
}

const rc = StyleSheet.create({
  card: {
    flexDirection: "column",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24, paddingTop: 16,
  },
  cardFirst: { paddingTop: 24 },
  cardLast: { paddingBottom: 24 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E5E5EA",
    marginTop: 16,
  },
  left: { flex: 1, gap: 10 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  badge: {
    backgroundColor: "#F2F3F6",
    borderRadius: 5,
    paddingHorizontal: 6, paddingVertical: 2,
    flexShrink: 0,
  },
  badgeText: { fontSize: 11, fontFamily: "Pretendard-SemiBold", color: "#8E8E8E" },
  title: { fontSize: 15, fontFamily: "Pretendard-Regular", color: Colors.text, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  meta: { fontSize: 13, fontFamily: "Pretendard-Regular", color: "#8E8E8E" },
  likeBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  heartImg: { width: 16, height: 16 },
  likeCount: { fontSize: 12, fontFamily: "Pretendard-Medium", color: "#8E8E8E" },
});

/* ─────────────────────────── 메인 화면 ─────────────────────────── */

const BODY_IMGS = [IMG_CHEST, IMG_BACK, IMG_SHOULDER, IMG_ARM, IMG_LEGS, IMG_CORE];

export default function ExerciseGuideScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"부위별" | "기구별">("부위별");
  const [bodyFilter, setBodyFilter] = useState("전체");
  const [equipFilter, setEquipFilter] = useState("전체");
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    [...ROUTINES, ...EQUIP_ROUTINES].forEach((r) => LikeStore.initCount(r.id, r.likes));
    BODY_IMGS.forEach((src) => {
      try {
        const uri = Image.resolveAssetSource(src).uri;
        if (uri) Image.prefetch(uri);
      } catch {}
    });
  }, []);

  useEffect(() => {
    const unsubscribe = LikeStore.subscribe(() => setTick((t) => t + 1));
    return () => {
      unsubscribe();
    };
  }, []);

  useFocusEffect(useCallback(() => {
    setTick((t) => t + 1);
  }, []));

  const handleLike = useCallback((id: string) => {
    LikeStore.toggle(id);
  }, []);

  const filteredRoutines = (tab === "부위별" ? ROUTINES : EQUIP_ROUTINES)
    .filter((r) => tab === "부위별"
      ? (bodyFilter === "전체" || r.bodyPart === bodyFilter)
      : true
    )
    .map((r) => ({
      ...r,
      likes: LikeStore.getCount(r.id),
      liked: LikeStore.isLiked(r.id),
    }));

  const topPad = isWeb ? 67 + APP_HEADER_H : insets.top + APP_HEADER_H;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* 타이틀 */}
      <View style={styles.titleArea}>
        <Text style={styles.title}>운동 배우기</Text>
      </View>

      {/* 세그먼트 탭 */}
      <SegmentTab options={["부위별", "기구별"]} selected={tab} onChange={(v) => { setTab(v as any); }} />

      {/* 필터 행 */}
      {tab === "부위별" && (
        <View style={styles.filterBg}>
          <FilterRow items={BODY_PARTS} selected={bodyFilter} onChange={setBodyFilter} />
        </View>
      )}

      {/* 사진으로 기구 찾기 버튼 (기구별 탭) */}
      {tab === "기구별" && (
        <Pressable
          style={styles.cameraCard}
          onPress={() => setShowActionSheet(true)}
        >
          <Image source={IMG_CAMERA} style={styles.cameraIcon} resizeMode="contain" />
          <Text style={styles.cameraText}>사진으로 기구 찾기</Text>
        </Pressable>
      )}

      {/* 루틴 목록 */}
      <ScrollView
        style={styles.listContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: isWeb ? 34 + GLOBAL_TAB_BAR_CONTENT_H : insets.bottom + GLOBAL_TAB_BAR_CONTENT_H + 24 },
        ]}
      >
        <View style={styles.listCard}>
          {filteredRoutines.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={40} color="#C7C7CC" />
              <Text style={styles.emptyText}>운동이 없습니다</Text>
            </View>
          ) : (
            filteredRoutines.map((item, idx) => (
              <RoutineCard
                key={item.id}
                item={item}
                onLike={handleLike}
                isFirst={idx === 0}
                isLast={idx === filteredRoutines.length - 1}
                isEquipTab={tab === "기구별"}
              />
            ))
          )}
        </View>
      </ScrollView>

      {/* 액션시트 모달 */}
      <Modal
        visible={showActionSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowActionSheet(false)}
      >
        <Pressable style={ast.overlay} onPress={() => setShowActionSheet(false)} />
        <View style={[ast.container, { paddingBottom: isWeb ? 34 : insets.bottom + 8 }]}>
          {/* 핸들 */}
          <View style={ast.handle} />

          {/* 옵션 카드 */}
          <View style={ast.card}>
            <Pressable
              style={ast.option}
              onPress={() => {
                setShowActionSheet(false);
                Alert.alert("카메라로 촬영", "준비 중입니다.");
              }}
            >
              <Image source={IMG_CAMERA} style={ast.optionIcon} resizeMode="contain" />
              <Text style={ast.optionText}>카메라로 촬영</Text>
            </Pressable>
            <Pressable
              style={ast.option}
              onPress={() => {
                setShowActionSheet(false);
                Alert.alert("갤러리에서 선택", "준비 중입니다.");
              }}
            >
              <Image source={IMG_GALLERY} style={ast.optionIcon} resizeMode="contain" />
              <Text style={ast.optionText}>갤러리에서 선택</Text>
            </Pressable>
          </View>

          {/* 취소 카드 */}
          <Pressable style={ast.cancelCard} onPress={() => setShowActionSheet(false)}>
            <Text style={ast.cancelText}>취소</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

/* ─────────────────────────── 스타일 ─────────────────────────── */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F2F7" },

  /* 타이틀 */
  titleArea: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 0 },
  title: { fontSize: 18, fontFamily: "Pretendard-Medium", color: Colors.text, marginBottom: 4 },

  /* 필터 */
  filterBg: { marginTop: 4, paddingBottom: 16 },

  /* 사진으로 기구 찾기 */
  cameraCard: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16, marginTop: 4, marginBottom: 16,
    borderRadius: 14,
    paddingVertical: 16,
    ...iosShadowLight,
  },
  cameraIcon: { width: 20, height: 20 },
  cameraText: { fontSize: 15, fontFamily: "Pretendard-Medium", color: Colors.text },

  /* 목록 */
  listContainer: { flex: 1, backgroundColor: "#F2F2F7" },
  listContent: { paddingTop: 0, paddingHorizontal: 16 },
  listCard: {
    borderRadius: 14, overflow: "hidden",
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
    ...iosShadowLight,
  },

  /* 빈 상태 */
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15, fontFamily: "Pretendard-Regular", color: "#8E8E8E" },
});

/* ─────────────────────────── 액션시트 스타일 ─────────────────────────── */

const ast = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  container: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  handle: {
    alignSelf: "center",
    width: 36, height: 4,
    borderRadius: 2,
    backgroundColor: "#C7C7CC",
    marginBottom: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  optionIcon: { width: 22, height: 22 },
  optionText: {
    fontSize: 16,
    fontFamily: "Pretendard-Medium",
    color: Colors.text,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E5E5EA",
    marginLeft: 56,
  },
  cancelCard: {
    backgroundColor: "#F3F4F7",
    borderRadius: 14,
    alignItems: "center",
    paddingVertical: 18,
    marginBottom: 8,
  },
  cancelText: {
    fontSize: 16,
    fontFamily: "Pretendard-SemiBold",
    color: Colors.text,
  },
});
