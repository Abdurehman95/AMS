import { ApiClientError } from "@/services/api-client";
import type {
  ChangePasswordPayload,
  UpdateUserProfilePayload,
  UpdateUserProfileResponse,
  UserProfileData,
} from "@/services/profile-service/profile.types";

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as {
    detail?: string;
    message?: string;
    error?: string;
  } & T;

  if (!res.ok) {
    const message =
      payload.detail ??
      payload.message ??
      payload.error ??
      `Request failed (${res.status})`;
    throw new ApiClientError(
      {
        status: res.status,
        title: message,
        detail: message,
        errorCode:
          res.status === 401
            ? "UNAUTHORIZED"
            : res.status === 403
              ? "FORBIDDEN"
              : "INTERNAL_ERROR",
      },
      message,
    );
  }
  return payload;
}

export const profileServiceClient = {
  async getMyProfile(): Promise<UserProfileData> {
    const res = await fetch("/api/profile", {
      method: "GET",
      cache: "no-store",
    });
    const body = await parseJsonResponse<{ profile: UserProfileData }>(res);
    return body.profile;
  },

  async updateMyProfile(
    payload: UpdateUserProfilePayload,
  ): Promise<UpdateUserProfileResponse> {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    return parseJsonResponse<UpdateUserProfileResponse>(res);
  },

  async uploadMyAvatar(file: File): Promise<UserProfileData> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/profile/avatar", {
      method: "POST",
      body: formData,
      cache: "no-store",
    });
    const body = await parseJsonResponse<{ profile: UserProfileData }>(res);
    return body.profile;
  },

  async removeMyAvatar(): Promise<UserProfileData> {
    const res = await fetch("/api/profile/avatar", {
      method: "DELETE",
      cache: "no-store",
    });
    const body = await parseJsonResponse<{ profile: UserProfileData }>(res);
    return body.profile;
  },

  async changeMyPassword(
    payload: ChangePasswordPayload,
  ): Promise<{ updated: boolean; message: string }> {
    const res = await fetch("/api/profile/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    return parseJsonResponse<{ updated: boolean; message: string }>(res);
  },
};

