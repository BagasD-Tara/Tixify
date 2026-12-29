import { MaxContentWidth, Palette, Radius } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "@/lib/haptics";
import { isSupabaseConfigured } from "@/lib/supabase";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";

function TixifyMark() {
  return (
    <View style={styles.brandMark} accessible={false}>
      <Svg width={34} height={34} viewBox="0 0 36 36" fill="none">
        <Rect width={36} height={36} rx={10} fill={Palette.primary} />
        <Path
          d="M8.5 13C8.5 11.8954 9.39543 11 10.5 11H25.5C26.6046 11 27.5 11.8954 27.5 13V15.5C26.1193 15.5 25 16.6193 25 18C25 19.3807 26.1193 20.5 27.5 20.5V23C27.5 24.1046 26.6046 25 25.5 25H10.5C9.39543 25 8.5 24.1046 8.5 23V20.5C9.88071 20.5 11 19.3807 11 18C11 16.6193 9.88071 15.5 8.5 15.5V13Z"
          fill={Palette.white}
        />
        <Path
          d="M18 14.2L19.05 16.33L21.4 16.67L19.7 18.33L20.1 20.67L18 19.56L15.9 20.67L16.3 18.33L14.6 16.67L16.95 16.33L18 14.2Z"
          fill={Palette.gold}
        />
      </Svg>
    </View>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, signUp, isAuthSubmitting } = useAuth();

  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleModeSwitch = async (nextSignUp: boolean) => {
    if (isSignUpMode === nextSignUp || isAuthSubmitting) {
      return;
    }
    await triggerSelectionHaptic();
    setIsSignUpMode(nextSignUp);
    setErrorMessage(null);
    setInfoMessage(null);
  };

  const handleSubmit = async () => {
    await triggerImpactHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setErrorMessage(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Warning);
      setErrorMessage("Email dan kata sandi wajib diisi.");
      return;
    }

    if (password.length < 6) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Warning);
      setErrorMessage("Kata sandi minimal 6 karakter.");
      return;
    }

    if (isSignUpMode) {
      const result = await signUp(email, password);
      if (result.error) {
        await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
        setErrorMessage(result.error);
      } else if (result.needsEmailConfirmation) {
        await triggerNotificationHaptic(
          Haptics.NotificationFeedbackType.Success,
        );
        setInfoMessage(
          "Akun berhasil dibuat. Periksa kotak masuk email Anda untuk konfirmasi sebelum masuk.",
        );
      }
      return;
    }

    const result = await signIn(email, password);
    if (result.error) {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Error);
      setErrorMessage(result.error);
    } else {
      await triggerNotificationHaptic(Haptics.NotificationFeedbackType.Success);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(229, 9, 20, 0.24)", "rgba(14, 16, 21, 0)"]}
        locations={[0, 0.65]}
        style={styles.topGlow}
        pointerEvents="none"
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 32, 56),
              paddingBottom: Math.max(insets.bottom + 24, 32),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.innerColumn}>
            <View style={styles.headerBlock}>
              <View style={styles.brandRow}>
                <TixifyMark />
                <Text style={styles.brandName}>TIXIFY</Text>
              </View>
              <Text style={styles.headline}>
                {isSignUpMode
                  ? "Buat akun bioskop Anda"
                  : "Selamat datang kembali"}
              </Text>
              <Text style={styles.subtitle}>
                {isSignUpMode
                  ? "Daftar untuk memesan kursi, menyimpan e-tiket, dan menerima pengingat tayang."
                  : "Masuk untuk memilih jadwal film, kursi studio, dan akses e-tiket Anda."}
              </Text>
            </View>

            <View style={styles.modeSwitch} accessibilityRole="tablist">
              <Pressable
                style={[
                  styles.modeButton,
                  !isSignUpMode && styles.modeButtonActive,
                ]}
                onPress={() => handleModeSwitch(false)}
                accessibilityRole="tab"
                accessibilityState={{ selected: !isSignUpMode }}
                accessibilityLabel="Mode Masuk"
              >
                <Text
                  style={[
                    styles.modeText,
                    !isSignUpMode && styles.modeTextActive,
                  ]}
                >
                  Masuk
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modeButton,
                  isSignUpMode && styles.modeButtonActive,
                ]}
                onPress={() => handleModeSwitch(true)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSignUpMode }}
                accessibilityLabel="Mode Daftar"
              >
                <Text
                  style={[
                    styles.modeText,
                    isSignUpMode && styles.modeTextActive,
                  ]}
                >
                  Daftar
                </Text>
              </Pressable>
            </View>

            <View style={styles.formCard}>
              {!isSupabaseConfigured && (
                <View style={styles.warningBox}>
                  <Ionicons
                    name="warning-outline"
                    size={18}
                    color={Palette.gold}
                  />
                  <Text style={styles.warningText}>
                    File .env belum dikonfigurasi. Salin .env.example menjadi
                    .env dan isi kredensial Supabase Anda.
                  </Text>
                </View>
              )}

              {errorMessage && (
                <View style={styles.errorBox} accessibilityLiveRegion="polite">
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color={Palette.danger}
                  />
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              )}

              {infoMessage && (
                <View style={styles.infoBox} accessibilityLiveRegion="polite">
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={Palette.success}
                  />
                  <Text style={styles.infoText}>{infoMessage}</Text>
                </View>
              )}

              <Text style={styles.label}>Alamat Email</Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === "email" && styles.inputWrapFocused,
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={19}
                  color={
                    focusedField === "email"
                      ? Palette.textPrimary
                      : Palette.textMuted
                  }
                />
                <TextInput
                  style={styles.input}
                  placeholder="nama@email.com"
                  placeholderTextColor={Palette.textMuted}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  editable={!isAuthSubmitting}
                  accessibilityLabel="Alamat Email"
                />
              </View>

              <Text style={styles.label}>Kata Sandi</Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === "password" && styles.inputWrapFocused,
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color={
                    focusedField === "password"
                      ? Palette.textPrimary
                      : Palette.textMuted
                  }
                />
                <TextInput
                  style={styles.input}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={Palette.textMuted}
                  secureTextEntry={!showPassword}
                  autoComplete={isSignUpMode ? "new-password" : "password"}
                  textContentType={isSignUpMode ? "newPassword" : "password"}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  editable={!isAuthSubmitting}
                  accessibilityLabel="Kata Sandi"
                />
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setShowPassword((prev) => !prev);
                  }}
                  style={styles.eyeButton}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={Palette.textSecondary}
                  />
                </Pressable>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.submitButton,
                  pressed && styles.submitButtonPressed,
                  isAuthSubmitting && styles.buttonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={isAuthSubmitting}
                accessibilityRole="button"
                accessibilityLabel={
                  isSignUpMode ? "Daftar akun baru" : "Masuk ke Tixify"
                }
              >
                {isAuthSubmitting ? (
                  <ActivityIndicator color={Palette.onPrimary} />
                ) : (
                  <View style={styles.submitInner}>
                    <Text style={styles.submitText}>
                      {isSignUpMode ? "Buat Akun" : "Masuk Sekarang"}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={18}
                      color={Palette.onPrimary}
                    />
                  </View>
                )}
              </Pressable>
            </View>

            <View style={styles.footerRow}>
              <Text style={styles.footerHint}>
                {isSignUpMode ? "Sudah punya akun?" : "Baru di Tixify?"}
              </Text>
              <Pressable
                onPress={() => handleModeSwitch(!isSignUpMode)}
                disabled={isAuthSubmitting}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.footerLink}>
                  {isSignUpMode ? "Masuk di sini" : "Daftar gratis"}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  flex: {
    flex: 1,
  },
  topGlow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  innerColumn: {
    width: "100%",
    maxWidth: Math.min(MaxContentWidth, 460),
    alignSelf: "center",
  },
  headerBlock: {
    marginBottom: 24,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
  brandMark: {
    width: 34,
    height: 34,
  },
  brandName: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 2.2,
    color: Palette.textPrimary,
  },
  headline: {
    fontSize: 28,
    fontWeight: "800",
    color: Palette.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: Palette.textSecondary,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    padding: 4,
    marginBottom: 18,
  },
  modeButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.sm,
    justifyContent: "center",
    alignItems: "center",
  },
  modeButtonActive: {
    backgroundColor: Palette.primary,
  },
  modeText: {
    fontSize: 15,
    fontWeight: "700",
    color: Palette.textSecondary,
  },
  modeTextActive: {
    color: Palette.onPrimary,
  },
  formCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.textSecondary,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 52,
    gap: 10,
    marginBottom: 16,
  },
  inputWrapFocused: {
    borderColor: Palette.primary,
  },
  input: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 15,
    paddingVertical: 12,
  },
  eyeButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  submitButton: {
    backgroundColor: Palette.primary,
    borderRadius: Radius.md,
    minHeight: 52,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 6,
  },
  submitButtonPressed: {
    backgroundColor: Palette.primaryPressed,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  submitInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  submitText: {
    color: Palette.onPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: Palette.dangerSoft,
    borderColor: Palette.dangerBorder,
    borderWidth: 1,
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: Palette.dangerText,
    fontSize: 13,
    lineHeight: 19,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: Palette.successSoft,
    borderColor: Palette.successBorder,
    borderWidth: 1,
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    color: Palette.successText,
    fontSize: 13,
    lineHeight: 19,
  },
  warningBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: Palette.goldSoft,
    borderColor: Palette.goldBorder,
    borderWidth: 1,
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
    color: Palette.warningText,
    fontSize: 13,
    lineHeight: 19,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 22,
  },
  footerHint: {
    fontSize: 14,
    color: Palette.textSecondary,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "700",
    color: Palette.primary,
  },
});
