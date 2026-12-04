"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, ShieldBan, UserRound, UserRoundX } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { apiFetch } from "@/lib/api-client";

type BlockedUser = {
  id: string;
  createdAt: string;
  blocked: {
    id: string;
    profile: {
      username: string;
      displayName: string;
      avatarUrl: string | null;
    } | null;
  };
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "").join("") || "N";
}

function messageFrom(payload: { message?: string | string[] }, fallback: string) {
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return typeof payload.message === "string" ? payload.message : fallback;
}

export default function BlockedUsersPage() {
  const { user, loading: authLoading } = useAuth();
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [unblocking, setUnblocking] = useState<string | null>(null);

  const loadBlockedUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/blocks");
      const payload = await response.json().catch(() => ({})) as {
        blockedUsers?: BlockedUser[];
        message?: string | string[];
      };
      if (!response.ok) throw new Error(messageFrom(payload, "Unable to load blocked users."));
      if (!Array.isArray(payload.blockedUsers)) {
        throw new Error("The server returned an unexpected blocked-users response.");
      }
      setBlockedUsers(payload.blockedUsers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load blocked users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    void loadBlockedUsers();
  }, [authLoading, user, loadBlockedUsers]);

  async function handleUnblock(username: string) {
    if (!window.confirm(
      `Unblock @${username}?\n\nThis will allow interaction again, but it will not restore any previous connection or pending request.`,
    )) return;

    setUnblocking(username);
    setError("");
    setSuccess("");
    try {
      const response = await apiFetch(`/blocks/${encodeURIComponent(username)}`, {
        method: "DELETE",
      });
      const payload = await response.json().catch(() => ({})) as { message?: string | string[] };
      if (!response.ok) throw new Error(messageFrom(payload, "Unable to unblock this user."));
      setBlockedUsers((current) => current.filter(
        (entry) => entry.blocked.profile?.username.toLowerCase() !== username.toLowerCase(),
      ));
      setSuccess(`@${username} has been unblocked.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to unblock this user.");
    } finally {
      setUnblocking(null);
    }
  }

  if (authLoading) {
    return <div className="blocked-page-state" role="status"><LoaderCircle className="connect-spinner" />Checking your session…</div>;
  }

  if (!user) {
    return (
      <section className="page-stack blocked-page">
        <div className="page-intro">
          <span className="eyebrow">ACCOUNT SETTINGS</span>
          <h1>Blocked users</h1>
          <p>Sign in to manage the people you have blocked.</p>
        </div>
        <Link className="button button-dark blocked-signin" href="/login">Sign in</Link>
      </section>
    );
  }

  return (
    <section className="page-stack blocked-page">
      <div className="blocked-page-heading">
        <div>
          <span className="eyebrow">YOUR ACCOUNT</span>
          <h1>Blocked users</h1>
          <p>Manage who can interact with you on Nomadly.</p>
        </div>
        <Link href="/connect" className="button button-outline"><ArrowLeft size={15} /> Back to discovery</Link>
      </div>

      <div className="blocked-policy-note">
        <ShieldBan size={19} />
        <p>Blocking removes any existing connection or pending request between you. Unblocking does not restore it; a new connection request would be needed.</p>
      </div>

      {error && <div className="profile-alert profile-alert-error" role="alert">{error}</div>}
      {success && <div className="profile-alert profile-alert-success" role="status">{success}</div>}

      {loading ? (
        <div className="blocked-page-state" role="status"><LoaderCircle className="connect-spinner" />Loading blocked users…</div>
      ) : blockedUsers.length === 0 ? (
        <div className="connect-state blocked-empty">
          <UserRoundX size={30} />
          <h3>You haven't blocked anyone</h3>
          <p>People you block from traveller discovery will appear here.</p>
          <Link href="/connect" className="button button-outline">Explore travellers</Link>
        </div>
      ) : (
        <div className="blocked-users-list">
          {blockedUsers.map((entry) => {
            const profile = entry.blocked.profile;
            if (!profile) {
              return (
                <article className="blocked-user-card" key={entry.id}>
                  <div className="blocked-user-avatar"><UserRound size={21} /></div>
                  <div className="blocked-user-copy"><strong>Unavailable profile</strong><span>This profile is no longer available.</span></div>
                </article>
              );
            }
            const isUnblocking = unblocking === profile.username;
            return (
              <article className="blocked-user-card" key={entry.id}>
                <div className="blocked-user-avatar">
                  {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : <span>{initials(profile.displayName)}</span>}
                </div>
                <div className="blocked-user-copy">
                  <strong>{profile.displayName}</strong>
                  <span>@{profile.username}</span>
                  <small>Blocked {new Date(entry.createdAt).toLocaleDateString()}</small>
                </div>
                <button className="button button-outline blocked-unblock-button" type="button"
                  disabled={Boolean(unblocking)} onClick={() => void handleUnblock(profile.username)}>
                  {isUnblocking ? <LoaderCircle className="connect-spinner" size={14} /> : null}
                  {isUnblocking ? "Unblocking…" : "Unblock"}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
