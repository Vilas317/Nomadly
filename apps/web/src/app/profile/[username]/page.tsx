
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Globe2,
  Languages,
  LoaderCircle,
  MapPin,
  Plane,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

type PublicProfile = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  homeLocation: {
    city: string | null;
    state: string | null;
    country: string | null;
  };
  travelStyle: string | null;
  interests: string[];
  languages: string[];
};

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const username = params.username;

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setNotFound(false);
      setError("");
      setProfile(null);

      try {
        const response = await apiFetch(
          `/public/profiles/${encodeURIComponent(username)}`,
          { method: "GET" }
        );

        if (response.status === 404) {
          if (active) setNotFound(true);
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to load this profile.");
        }

        const payload = await response.json() as {
          profile?: PublicProfile;
        };

        if (!payload.profile) {
          throw new Error("The profile response was incomplete.");
        }

        if (active) setProfile(payload.profile);
      } catch {
        if (active) {
          setError("We couldn't load this profile. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    if (username) void loadProfile();

    return () => {
      active = false;
    };
  }, [username]);

  const location = profile
    ? [
        profile.homeLocation.city,
        profile.homeLocation.state,
        profile.homeLocation.country,
      ].filter(Boolean).join(", ")
    : "";

  const initials = (profile?.displayName || "N")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="page-stack public-profile-page">
      <section className="page-intro">
        <span className="eyebrow">TRAVELLER PROFILE</span>
        <h1>Every traveller has a story.</h1>
        <p>Discover the people and passions behind the journeys.</p>
      </section>

      {loading && (
        <div className="public-profile-state">
          <LoaderCircle className="spin" size={22} />
          <span>Loading traveller profile…</span>
        </div>
      )}

      {!loading && notFound && (
        <section className="trip-empty">
          <div className="empty-icon">
            <UserRound size={26} />
          </div>
          <span className="eyebrow">PROFILE UNAVAILABLE</span>
          <h2>This profile isn't available.</h2>
          <p>
            The profile may be private, may not exist, or may no longer
            be available.
          </p>
          <Link href="/explore" className="button button-dark">
            <ArrowLeft size={15} /> Explore Nomadly
          </Link>
        </section>
      )}

      {!loading && error && (
        <section className="trip-empty" role="alert">
          <div className="empty-icon">
            <AlertCircle size={26} />
          </div>
          <h2>Something went wrong.</h2>
          <p>{error}</p>
          <button
            className="button button-dark"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </section>
      )}

      {!loading && profile && (
        <section className="profile-card">
          <div className="profile-cover" />

          <div className="profile-main">
            <div className="public-profile-avatar">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={`${profile.displayName}'s profile`}
                />
              ) : (
                initials
              )}
            </div>

            <span className="eyebrow public-profile-label">
              NOMADLY TRAVELLER
            </span>

            <h2>{profile.displayName}</h2>
            <p className="profile-handle">@{profile.username}</p>

            <p className="muted profile-bio">
              {profile.bio || "This traveller hasn't added a story yet."}
            </p>

            <div className="profile-detail-row">
              {location && (
                <span>
                  <MapPin size={15} />
                  {location}
                </span>
              )}

              {profile.travelStyle && (
                <span>
                  <Plane size={15} />
                  {profile.travelStyle}
                </span>
              )}
            </div>

            {profile.interests.length > 0 && (
              <div className="public-profile-section">
                <h3>
                  <Globe2 size={17} /> Travel interests
                </h3>
                <div className="person-tags">
                  {profile.interests.map((interest) => (
                    <span className="chip" key={interest}>
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {profile.languages.length > 0 && (
              <div className="public-profile-section">
                <h3>
                  <Languages size={17} /> Languages
                </h3>
                <div className="person-tags">
                  {profile.languages.map((language) => (
                    <span className="chip" key={language}>
                      {language}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="public-profile-footer">
              <span>Sharing stories. Discovering places.</span>
              <Link href="/explore" className="text-link">
                Explore Nomadly <ArrowLeft size={14} />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
