import { createHash } from "crypto";
export function credentialVersion(hash: string | null | undefined): string {
  return createHash("sha256")
    .update(hash ?? "no-password")
    .digest("hex");
}

export function adminCredentialVersion(user:{passwordHash?:string|null;mfaEnabled?:boolean;mfaSecret?:string|null}):string { return credentialVersion(JSON.stringify([user.passwordHash??null,!!user.mfaEnabled,user.mfaEnabled?user.mfaSecret:null])); }
