import React, { useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  Dimensions,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";

let WebView: any = null;
if (Platform.OS !== "web") {
  WebView = require("react-native-webview").WebView;
}

interface ExerciseVideoPlayerModalProps {
  visible: boolean;
  onClose: () => void;
  videoUrl: string;
  title: string;
  platform?: "youtube" | "tiktok" | "vimeo" | "other";
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

function getEmbedUrl(url: string, platform: string): string {
  if (platform === "youtube" || url.includes("youtube.com") || url.includes("youtu.be")) {
    let videoId = "";
    if (url.includes("youtube.com/shorts/")) {
      videoId = url.split("youtube.com/shorts/")[1]?.split("?")[0]?.split("/")[0] || "";
    } else if (url.includes("youtu.be/")) {
      videoId = url.split("youtu.be/")[1]?.split("?")[0] || "";
    } else if (url.includes("youtube.com/watch")) {
      const urlParams = new URLSearchParams(url.split("?")[1]);
      videoId = urlParams.get("v") || "";
    } else if (url.includes("youtube.com/embed/")) {
      videoId = url.split("youtube.com/embed/")[1]?.split("?")[0] || "";
    }
    if (videoId) {
      return `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1`;
    }
  }
  
  if (platform === "vimeo" || url.includes("vimeo.com")) {
    const vimeoId = url.split("vimeo.com/")[1]?.split("?")[0] || "";
    if (vimeoId) {
      return `https://player.vimeo.com/video/${vimeoId}?autoplay=1`;
    }
  }
  
  if (platform === "tiktok" || url.includes("tiktok.com")) {
    return url;
  }
  
  return url;
}

export function ExerciseVideoPlayerModal({
  visible,
  onClose,
  videoUrl,
  title,
  platform = "youtube",
}: ExerciseVideoPlayerModalProps) {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(true);

  const embedUrl = getEmbedUrl(videoUrl, platform);

  const handleLoadEnd = useCallback(() => {
    setIsLoading(false);
  }, []);

  const handleLoadStart = useCallback(() => {
    setIsLoading(true);
  }, []);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={80} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.85)" }]} />
        )}
        
        <View style={[styles.container, { paddingTop: insets.top + Spacing.lg }]}>
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <ThemedText type="h4" numberOfLines={2} style={styles.title}>
                {title}
              </ThemedText>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeButton, { backgroundColor: theme.backgroundSecondary }]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>

          <View style={[styles.videoContainer, { backgroundColor: Colors.dark.backgroundRoot }]}>
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.primary} />
                <ThemedText type="small" style={styles.loadingText}>
                  Loading video...
                </ThemedText>
              </View>
            ) : null}
            
            {Platform.OS === "web" ? (
              <iframe
                src={embedUrl}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  borderRadius: BorderRadius.lg,
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                onLoad={() => setIsLoading(false)}
              />
            ) : WebView ? (
              <WebView
                source={{ uri: embedUrl }}
                style={[styles.webview, isLoading && styles.webviewHidden]}
                onLoadStart={handleLoadStart}
                onLoadEnd={handleLoadEnd}
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                javaScriptEnabled
                domStorageEnabled
                allowsFullscreenVideo
                scalesPageToFit
              />
            ) : (
              <View style={styles.loadingContainer}>
                <ThemedText type="body" style={styles.loadingText}>
                  Video playback not available
                </ThemedText>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={[styles.doneButton, { backgroundColor: theme.primary }]}
            >
              <ThemedText type="body" style={styles.doneButtonText}>
                Done
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.lg,
  },
  titleContainer: {
    flex: 1,
    marginRight: Spacing.md,
  },
  title: {
    color: Colors.dark.text,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  videoContainer: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    position: "relative",
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  loadingText: {
    marginTop: Spacing.md,
    color: Colors.dark.textSecondary,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  webviewHidden: {
    opacity: 0,
  },
  footer: {
    marginTop: Spacing.lg,
    alignItems: "center",
  },
  doneButton: {
    paddingHorizontal: Spacing["2xl"],
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  doneButtonText: {
    color: Colors.dark.buttonText,
    fontWeight: "600",
  },
});
