"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  Globe,
  Info,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Pencil,
  Phone,
  Settings,
  ShieldCheck,
  User,
  UserRound,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { AvatarUploadDialog } from "@/features/profile/components/avatar-upload-dialog";
import { ChangePasswordDialog } from "@/features/profile/components/change-password-dialog";
import { profileServiceClient } from "@/services/profile-service/client";
import { ErrorState } from "@/shared/components/feedback/error-state";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { LoadingState } from "@/shared/components/feedback/loading-state";
import { FormField } from "@/shared/components/forms/form-field";
import { ROLE_LABELS } from "@/shared/constants/roles";
import { useTheme, type ThemeMode } from "@/shared/providers/ThemeProvider";
import { useToast } from "@/shared/providers/ToastProvider";

const LANGUAGE_STORAGE_KEY = "asset-erp.pref.language";
const NOTIFICATIONS_STORAGE_KEY = "asset-erp.pref.notifications";

type PreferredLanguage = "en" | "am";

const LANGUAGE_LABELS: Record<PreferredLanguage, string> = {
  en: "English",
  am: "Amharic",
};

const THEME_LABELS: Record<ThemeMode, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

const PREF_EVENT = "asset-erp-pref-change";

function subscribePreferences(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === LANGUAGE_STORAGE_KEY ||
      event.key === NOTIFICATIONS_STORAGE_KEY
    ) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(PREF_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PREF_EVENT, callback);
  };
}

function getLanguageSnapshot(): PreferredLanguage {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return saved === "am" ? "am" : "en";
  } catch {
    return "en";
  }
}

function getNotificationsSnapshot(): boolean {
  try {
    const saved = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    return saved !== "false";
  } catch {
    return true;
  }
}

const getServerLanguageSnapshot = (): PreferredLanguage => "en";
const getServerNotificationsSnapshot = (): boolean => true;

function resolveInitials(name?: string | null, username?: string | null): string {
  const source = (name ?? username ?? "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function StatusPill({ status }: { status: "ACTIVE" | "INACTIVE" | "UNKNOWN" }) {
  const isActive = status === "ACTIVE";
  const label =
    status === "ACTIVE" ? "Active" : status === "INACTIVE" ? "Inactive" : "Unknown";

  return (
    <span
      className={
        isActive
          ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
      }
    >
      <span
        className={
          isActive
            ? "size-1.5 rounded-full bg-emerald-500"
            : "size-1.5 rounded-full bg-muted-foreground"
        }
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function UserProfileWorkspace() {
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const profileQuery = useQuery({
    queryKey: ["user", "self-profile"],
    queryFn: () => profileServiceClient.getMyProfile(),
  });

  const [isEditing, setIsEditing] = useState(false);
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [firstNameOverride, setFirstNameOverride] = useState<string | null>(null);
  const [lastNameOverride, setLastNameOverride] = useState<string | null>(null);
  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [phoneOverride, setPhoneOverride] = useState<string | null>(null);
  const [employeeCodeOverride, setEmployeeCodeOverride] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotes, setSaveNotes] = useState<string[]>([]);

  // Non-sensitive UI preferences persisted locally via external store
  const language = useSyncExternalStore(
    subscribePreferences,
    getLanguageSnapshot,
    getServerLanguageSnapshot,
  );
  const notificationsEnabled = useSyncExternalStore(
    subscribePreferences,
    getNotificationsSnapshot,
    getServerNotificationsSnapshot,
  );

  const firstName = firstNameOverride ?? profileQuery.data?.firstName ?? "";
  const lastName = lastNameOverride ?? profileQuery.data?.lastName ?? "";
  const email = emailOverride ?? profileQuery.data?.email ?? "";
  const phone = phoneOverride ?? profileQuery.data?.phone ?? "";
  const employeeCode =
    employeeCodeOverride ?? profileQuery.data?.employee?.employeeCode ?? "";

  const startEditing = () => {
    setSaveError(null);
    setFirstNameOverride(null);
    setLastNameOverride(null);
    setEmailOverride(null);
    setPhoneOverride(null);
    setEmployeeCodeOverride(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setSaveError(null);
    setFirstNameOverride(null);
    setLastNameOverride(null);
    setEmailOverride(null);
    setPhoneOverride(null);
    setEmployeeCodeOverride(null);
    setIsEditing(false);
  };

  const handleLanguageChange = (nextValue: string | null) => {
    if (nextValue !== "en" && nextValue !== "am") {
      return;
    }
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextValue);
      window.dispatchEvent(new Event(PREF_EVENT));
    } catch {
      // Ignore storage error
    }
    notify({
      tone: "info",
      title: "Language preference updated",
      description: `Preferred language set to ${LANGUAGE_LABELS[nextValue]}.`,
    });
  };

  const handleThemeChange = (nextValue: string | null) => {
    if (nextValue !== "light" && nextValue !== "dark" && nextValue !== "system") {
      return;
    }
    setTheme(nextValue);
    notify({
      tone: "info",
      title: "Theme preference updated",
      description: `Interface theme set to ${THEME_LABELS[nextValue]}.`,
    });
  };

  const handleNotificationsToggle = (checked: boolean) => {
    try {
      window.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, String(checked));
      window.dispatchEvent(new Event(PREF_EVENT));
    } catch {
      // Ignore storage error
    }
    notify({
      tone: "info",
      title: checked ? "Notifications enabled" : "Notifications muted",
      description: checked
        ? "In-app operational notifications are active."
        : "Optional notification alerts have been muted on this device.",
    });
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim();

    if (!cleanFirst || !cleanLast) {
      setSaveError("First name and last name are required.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSaveError("Enter a valid email address.");
      return;
    }

    setSaveError(null);
    setSaveNotes([]);
    setSaving(true);
    try {
      const cleanCode = employeeCode.trim();
      const result = await profileServiceClient.updateMyProfile({
        firstName: cleanFirst,
        lastName: cleanLast,
        email: cleanEmail,
        phone: phone.trim(),
        ...(cleanCode ? { employeeCode: cleanCode } : {}),
      });
      setFirstNameOverride(null);
      setLastNameOverride(null);
      setEmailOverride(null);
      setPhoneOverride(null);
      setEmployeeCodeOverride(null);
      setSaveNotes(result.notes ?? []);
      setIsEditing(false);
      queryClient.setQueryData(["user", "self-profile"], result.profile);
      await queryClient.invalidateQueries({ queryKey: ["user", "self-profile"] });
      await refreshSession();
      notify({
        tone: "success",
        title: "Profile updated",
        description: `Saved to ${result.updatedSources.join(" & ")}.`,
      });
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setSaveError(msg);
      notify({
        tone: "destructive",
        title: "Unable to update profile",
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  if (profileQuery.isLoading) {
    return <LoadingState rows={5} label="Loading your Asset-ERP profile..." />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Unable to load profile"
        message={resolveErrorMessage(profileQuery.error)}
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data;
  const initials = resolveInitials(profile.fullName, profile.username);
  const primaryRole = profile.roles[0] ?? null;
  const primaryRoleTitle =
    profile.employee?.jobTitle ??
    (primaryRole ? ROLE_LABELS[primaryRole] : "Authenticated User");
  const departmentLabel = profile.employee?.departmentName ?? "No department linked";
  const systemRoleText =
    profile.roles.length > 0 ? profile.roles.join(", ") : "NONE";

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-lg bg-foreground/8 text-foreground">
          <UserRound className="size-5" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          My Profile
        </h1>
      </div>

      {saveNotes.length > 0 ? (
        <FeedbackBanner
          tone="info"
          title="Sync Notice"
          description={saveNotes.join(" ")}
        />
      ) : null}

      {/* Top Identity Summary Card */}
      <Card>
        <CardContent className="flex flex-col gap-5 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative shrink-0">
              <Avatar className="size-20 border border-border sm:size-22">
                {profile.picture ? (
                  <AvatarImage src={profile.picture} alt={profile.fullName} />
                ) : null}
                <AvatarFallback className="bg-primary/12 text-xl font-bold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => setAvatarDialogOpen(true)}
                title="Edit Profile Picture"
                aria-label="Edit Profile Picture"
                className="absolute right-0 bottom-0 flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-surface bg-foreground text-surface shadow-sm transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Camera className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="min-w-0 space-y-1.5">
              <h2 className="truncate text-xl font-bold tracking-tight text-foreground">
                {profile.fullName}
              </h2>
              <p className="truncate text-sm text-muted-foreground">
                {primaryRoleTitle} &bull; {departmentLabel}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={profile.accountStatus} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAvatarDialogOpen(true)}
                  className="h-7 gap-1.5 px-2.5 text-xs"
                >
                  <Camera className="size-3 text-primary" aria-hidden="true" />
                  <span>Edit Profile Picture</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 border-t border-border pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Employee ID
              </p>
              <p className="font-mono text-sm font-semibold text-foreground">
                {profile.employee?.employeeCode ?? "Not linked"}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Department
              </p>
              <p className="text-sm font-semibold text-foreground">
                {profile.employee?.departmentName ?? "Not linked"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Middle 2-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Personal Information */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
                <User className="size-4" aria-hidden="true" />
              </span>
              <CardTitle className="text-base font-semibold">
                Personal Information
              </CardTitle>
            </div>
            {!isEditing ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startEditing}
                className="gap-1.5"
              >
                <Pencil className="size-3.5 text-primary" aria-hidden="true" />
                <span>Edit</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={cancelEditing}
                disabled={saving}
              >
                Cancel
              </Button>
            )}
          </CardHeader>

          <CardContent className="pt-0">
            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-4 pt-2">
                {saveError ? (
                  <FeedbackBanner
                    tone="destructive"
                    title="Validation Error"
                    description={saveError}
                  />
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    htmlFor="profile-first-name"
                    label="First Name"
                    required
                  >
                    <Input
                      id="profile-first-name"
                      value={firstName}
                      onChange={(e) => setFirstNameOverride(e.target.value)}
                      placeholder="First name"
                      maxLength={80}
                      required
                    />
                  </FormField>
                  <FormField
                    htmlFor="profile-last-name"
                    label="Last Name"
                    required
                  >
                    <Input
                      id="profile-last-name"
                      value={lastName}
                      onChange={(e) => setLastNameOverride(e.target.value)}
                      placeholder="Last name"
                      maxLength={80}
                      required
                    />
                  </FormField>
                </div>

                <FormField htmlFor="profile-email" label="Email" required>
                  <Input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmailOverride(e.target.value)}
                    placeholder="user@company.com"
                    maxLength={120}
                    required
                  />
                </FormField>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    htmlFor="profile-phone"
                    label="Phone Number"
                    hint="Saved to your Asset-ERP profile and employee directory."
                  >
                    <Input
                      id="profile-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhoneOverride(e.target.value)}
                      placeholder="+251 9XX XXX XXX"
                      maxLength={40}
                    />
                  </FormField>

                  <FormField
                    htmlFor="profile-employee-code"
                    label="Employee ID"
                    hint={
                      profile.employee &&
                      !profile.capabilities.canManageEmployeeId
                        ? "Managed by System Administration."
                        : "Organization staff identifier (e.g. EMP-001)."
                    }
                  >
                    <Input
                      id="profile-employee-code"
                      value={employeeCode}
                      onChange={(e) => setEmployeeCodeOverride(e.target.value)}
                      placeholder="e.g. EMP-001"
                      maxLength={30}
                      disabled={
                        Boolean(profile.employee) &&
                        !profile.capabilities.canManageEmployeeId
                      }
                    />
                  </FormField>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cancelEditing}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="divide-y divide-border text-sm">
                <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[150px_1fr] sm:items-center sm:gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="size-4 shrink-0" aria-hidden="true" />
                    <span>Email</span>
                  </dt>
                  <dd className="min-w-0 truncate font-medium text-foreground">
                    {profile.email ?? "Not provided"}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[150px_1fr] sm:items-center sm:gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="size-4 shrink-0" aria-hidden="true" />
                    <span>Phone Number</span>
                  </dt>
                  <dd className="min-w-0 truncate font-medium text-foreground">
                    {profile.phone ?? "Not provided"}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[150px_1fr] sm:items-center sm:gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <User className="size-4 shrink-0" aria-hidden="true" />
                    <span>Username</span>
                  </dt>
                  <dd className="min-w-0 truncate font-mono text-xs font-medium text-foreground sm:text-sm">
                    {profile.username ?? "Not provided"}
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        {/* Employment Information */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
              <Briefcase className="size-4" aria-hidden="true" />
            </span>
            <CardTitle className="text-base font-semibold">
              Employment Information
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-0">
            <dl className="divide-y divide-border text-sm">
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Building2 className="size-4 shrink-0" aria-hidden="true" />
                  <span>Employee ID</span>
                </dt>
                <dd className="font-mono text-xs font-medium text-foreground sm:text-sm">
                  {profile.employee?.employeeCode ?? "Not linked"}
                </dd>
              </div>
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Users className="size-4 shrink-0" aria-hidden="true" />
                  <span>Department</span>
                </dt>
                <dd className="font-medium text-foreground">
                  {profile.employee?.departmentName ?? "Not linked"}
                </dd>
              </div>
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Briefcase className="size-4 shrink-0" aria-hidden="true" />
                  <span>Job Title</span>
                </dt>
                <dd className="font-medium text-foreground">
                  {primaryRoleTitle}
                </dd>
              </div>
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                  <span>System Role</span>
                </dt>
                <dd className="min-w-0 font-mono text-xs font-semibold text-foreground sm:text-sm">
                  {systemRoleText}
                </dd>
              </div>
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <CheckCircle2
                    className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Account Status</span>
                </dt>
                <dd>
                  <StatusPill status={profile.accountStatus} />
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* Bottom 2-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Security */}
        <Card id="security">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Lock className="size-4" aria-hidden="true" />
              </span>
              <CardTitle className="text-base font-semibold">
                Account Security
              </CardTitle>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPasswordDialogOpen(true)}
              className="gap-1.5"
            >
              <Lock className="size-3.5 text-primary" aria-hidden="true" />
              <span>Change Password</span>
            </Button>
          </CardHeader>

          <CardContent className="pt-0">
            <dl className="divide-y divide-border text-sm">
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <KeyRound className="size-4 shrink-0" aria-hidden="true" />
                  <span>Password</span>
                </dt>
                <dd className="flex items-center gap-1.5 font-medium text-foreground">
                  <span>Managed by Keycloak</span>
                  <span
                    title="Password changes and MFA are managed centrally through your Keycloak SSO account console."
                    aria-label="Password managed by Keycloak"
                    className="inline-flex text-muted-foreground"
                  >
                    <Info className="size-3.5" aria-hidden="true" />
                  </span>
                </dd>
              </div>
              <div className="flex flex-col gap-1 py-3 sm:grid sm:grid-cols-[160px_1fr] sm:items-center sm:gap-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <ShieldCheck
                    className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Account Access</span>
                </dt>
                <dd>
                  <StatusPill status={profile.accountStatus} />
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Preferences */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Settings className="size-4" aria-hidden="true" />
            </span>
            <CardTitle className="text-base font-semibold">Preferences</CardTitle>
          </CardHeader>

          <CardContent className="pt-0">
            <div className="divide-y divide-border text-sm">
              <div className="flex flex-col gap-2 py-3 sm:grid sm:grid-cols-[170px_1fr] sm:items-center sm:gap-3">
                <label
                  htmlFor="profile-preferred-language"
                  className="flex items-center gap-2 text-muted-foreground"
                >
                  <Globe className="size-4 shrink-0" aria-hidden="true" />
                  <span>Preferred Language</span>
                </label>
                <Select value={language} onValueChange={handleLanguageChange}>
                  <SelectTrigger id="profile-preferred-language" className="w-full">
                    <SelectValue>{LANGUAGE_LABELS[language]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="am">Amharic</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2 py-3 sm:grid sm:grid-cols-[170px_1fr] sm:items-center sm:gap-3">
                <label
                  htmlFor="profile-theme-mode"
                  className="flex items-center gap-2 text-muted-foreground"
                >
                  <Moon className="size-4 shrink-0" aria-hidden="true" />
                  <span>Theme</span>
                </label>
                <Select value={theme} onValueChange={handleThemeChange}>
                  <SelectTrigger id="profile-theme-mode" className="w-full">
                    <SelectValue>{THEME_LABELS[theme]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-3 py-3 sm:grid sm:grid-cols-[170px_1fr] sm:items-center">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Bell className="size-4 shrink-0" aria-hidden="true" />
                  <span>Notifications</span>
                </span>
                <div>
                  <Switch
                    checked={notificationsEnabled}
                    onCheckedChange={handleNotificationsToggle}
                    aria-label="Toggle notifications"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <AvatarUploadDialog
        open={avatarDialogOpen}
        onOpenChange={setAvatarDialogOpen}
        profile={profile}
        initials={initials}
      />
      <ChangePasswordDialog
        open={passwordDialogOpen}
        onOpenChange={setPasswordDialogOpen}
      />
    </div>
  );
}
