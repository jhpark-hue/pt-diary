import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Dimensions, Platform, View } from "react-native";
import { useAuth } from "@/lib/auth-context";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const PARALLAX_RANGE = 15;

export default function ParallaxBackground() {
  const { user } = useAuth();
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const bodyImage = user?.predictedBodyImage || user?.bodyImage;

  useEffect(() => {
    if (!bodyImage) return;

    if (Platform.OS === "web") {
      const handleMouseMove = (e: MouseEvent) => {
        const xRatio = (e.clientX / window.innerWidth - 0.5) * 2;
        const yRatio = (e.clientY / window.innerHeight - 0.5) * 2;
        Animated.spring(translateX, {
          toValue: xRatio * PARALLAX_RANGE,
          useNativeDriver: false,
          friction: 20,
          tension: 40,
        }).start();
        Animated.spring(translateY, {
          toValue: yRatio * PARALLAX_RANGE,
          useNativeDriver: false,
          friction: 20,
          tension: 40,
        }).start();
      };
      window.addEventListener("mousemove", handleMouseMove);
      return () => window.removeEventListener("mousemove", handleMouseMove);
    }

    let subscription: any;
    const setupSensors = async () => {
      try {
        const { accelerometer, SensorTypes, setUpdateIntervalForType } = await import("react-native-sensors");
        setUpdateIntervalForType(SensorTypes.accelerometer, 50);
        subscription = accelerometer.subscribe(({ x, y }: { x: number; y: number }) => {
          Animated.spring(translateX, {
            toValue: x * PARALLAX_RANGE,
            useNativeDriver: true,
            friction: 20,
            tension: 40,
          }).start();
          Animated.spring(translateY, {
            toValue: -y * PARALLAX_RANGE,
            useNativeDriver: true,
            friction: 20,
            tension: 40,
          }).start();
        });
      } catch (err) {
        // Sensors not available
      }
    };
    setupSensors();
    return () => {
      if (subscription) subscription.unsubscribe();
    };
  }, [bodyImage]);

  if (!bodyImage) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [
            { translateX },
            { translateY },
            { scale: 1.05 },
          ],
          pointerEvents: "none" as any,
        },
      ]}
    >
      <Animated.Image
        source={{ uri: bodyImage }}
        style={styles.image}
        resizeMode="cover"
        blurRadius={Platform.OS === "ios" ? 8 : 3}
      />
      <View style={styles.overlay} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
    zIndex: 0,
  },
  image: {
    width: SCREEN_WIDTH + PARALLAX_RANGE * 4,
    height: SCREEN_HEIGHT + PARALLAX_RANGE * 4,
    position: "absolute",
    top: -(PARALLAX_RANGE * 2),
    left: -(PARALLAX_RANGE * 2),
    opacity: 0.35,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(245, 246, 250, 0.65)",
  },
});
