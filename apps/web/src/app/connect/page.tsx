"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Heart,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  ShieldBan,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { apiFetch } from "@/lib/api-client";

type Traveller = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  travelStyle: string | null;
  interests: string[];
  languages: string[];
  homeLocation: {
    city: string | null;
    state: string | null;
    country: string | null;
  } | null;
};

type DiscoveryMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type DiscoveryResponse = {
  data: Traveller[];
  meta: DiscoveryMeta;
  message?: string | string[];
};

type Filters = {
  search: string;
  city: string;
  state: string;
  travelStyle: string;
  interests: string;
  languages: string;
};

const PAGE_SIZE = 12;

const EMPTY_FILTERS: Filters = {
  search: "",
  city: "",
  state: "",
  travelStyle: "",
  interests: "",
  languages: "",
};

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "").join("") || "N";
}

function getErrorMessage(payload: { message?: string | string[] }, fallback: string) {
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return typeof payload.message === "string" ? payload.message : fallback;
}

export default function ConnectPage() {
  const { user, loading: authLoading } = useAuth();
  const [travellers, setTravellers] = useState<Traveller[]>([]);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(EMPTY_FILTERS);
  const [meta, setMeta] = useState<DiscoveryMeta>({
    page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [blockingUsername, setBlockingUsername] = useState<string | null>(null);
  const [blockError, setBlockError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadTravellers() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      Object.entries(appliedFilters).forEach(([key, value]) => {
        const trimmed = value.trim();
        if (trimmed) params.set(key, trimmed);
      });

      try {
        const response = await apiFetch(`/public/profiles?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({})) as DiscoveryResponse;
        if (!response.ok) {
          throw new Error(getErrorMessage(payload, "Unable to load travellers. Please try again."));
        }
        if (!Array.isArray(payload.data) || !payload.meta) {
          throw new Error("The server returned an unexpected discovery response.");
        }
        setTravellers(payload.data);
        setMeta(payload.meta);
      } catch (err) {
        if (controller.signal.aborted) return;
        setTravellers([]);
        setError(err instanceof Error ? err.message : "Something went wrong while loading travellers.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadTravellers();
    return () => controller.abort();
  }, [page, appliedFilters]);

  function updateFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setPage(1);
    setAppliedFilters(EMPTY_FILTERS);
  }

  async function handleBlock(person: Traveller) {
    const confirmed = window.confirm(
      `Block @${person.username}?\n\nThey will be removed from your discovery results. Any existing connection or pending request between you will be deleted. Unblocking will not restore it.`,
    );
    if (!confirmed) return;

    setBlockError("");
    setBlockingUsername(person.username);
    try {
      const response = await apiFetch(`/blocks/${encodeURIComponent(person.username)}`, {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({})) as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, "Unable to block this traveller. Please try again."));
      }
      setTravellers((current) => current.filter(
        (traveller) => traveller.username.toLowerCase() !== person.username.toLowerCase(),
      ));
      setMeta((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
    } catch (err) {
      setBlockError(err instanceof Error ? err.message : "Unable to block this traveller.");
    } finally {
      setBlockingUsername(null);
    }
  }

  return (
    <div className="page-stack">
      <section className="page-intro">
        <span className="eyebrow">GOOD JOURNEYS START WITH PEOPLE</span>
        <h1>Find your kind of traveller.</h1>
        <p>Discover people with shared interests, travel styles and places they call home.</p>
      </section>

      <form className="filter-panel connect-filter-panel" onSubmit={applyFilters}>
        <div className="connect-search-field">
          <label htmlFor="traveller-search">Search travellers</label>
          <div className="connect-input-wrap">
            <Search size={16} />
            <input id="traveller-search" type="search" placeholder="Name or username"
              value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="traveller-city">City</label>
          <input id="traveller-city" type="text" placeholder="e.g. Raipur" value={filters.city}
            onChange={(event) => updateFilter("city", event.target.value)} />
        </div>
        <div>
          <label htmlFor="traveller-state">State</label>
          <input id="traveller-state" type="text" placeholder="e.g. Chhattisgarh" value={filters.state}
            onChange={(event) => updateFilter("state", event.target.value)} />
        </div>
        <div>
          <label htmlFor="traveller-style">Travel style</label>
          <select id="traveller-style" value={filters.travelStyle}
            onChange={(event) => updateFilter("travelStyle", event.target.value)}>
            <option value="">Any style</option>
            <option value="Adventure">Adventure</option>
            <option value="Backpacking">Backpacking</option>
            <option value="Budget">Budget</option>
            <option value="Cultural">Cultural</option>
            <option value="Luxury">Luxury</option>
            <option value="Relaxed">Relaxed</option>
            <option value="Solo">Solo</option>
          </select>
        </div>
        <div>
          <label htmlFor="traveller-interests">Interests</label>
          <input id="traveller-interests" type="text" placeholder="hiking, photography"
            value={filters.interests} onChange={(event) => updateFilter("interests", event.target.value)} />
          <span className="connect-field-hint">Separate multiple interests with commas</span>
        </div>
        <div>
          <label htmlFor="traveller-languages">Languages</label>
          <input id="traveller-languages" type="text" placeholder="English, Hindi"
            value={filters.languages} onChange={(event) => updateFilter("languages", event.target.value)} />
          <span className="connect-field-hint">Separate multiple languages with commas</span>
        </div>
        <div className="connect-filter-actions">
          <button className="button button-dark" type="submit" disabled={loading}>
            <SlidersHorizontal size={15} /> Find travellers
          </button>
          <button className="connect-clear-button" type="button" onClick={clearFilters}>Clear filters</button>
        </div>
      </form>

      <div className="section-heading compact connect-results-heading">
        <div>
          <h2>People you might connect with</h2>
          <p>{loading ? "Finding travellers…" : `${meta.total} ${meta.total === 1 ? "traveller" : "travellers"} found`}</p>
        </div>
      </div>

      {blockError && <div className="profile-alert profile-alert-error" role="alert">{blockError}</div>}

      {loading ? (
        <div className="connect-state" role="status">
          <LoaderCircle className="connect-spinner" size={25} /><span>Finding travellers for you…</span>
        </div>
      ) : error ? (
        <div className="connect-state connect-error" role="alert">
          <p>{error}</p>
          <button className="button button-outline" type="button"
            onClick={() => setAppliedFilters({ ...appliedFilters })}>Try again</button>
        </div>
      ) : travellers.length === 0 ? (
        <div className="connect-state">
          <Users size={28} /><h3>No travellers found</h3>
          <p>Try changing your search or clearing some filters.</p>
          <button className="button button-outline" type="button" onClick={clearFilters}>Clear filters</button>
        </div>
      ) : (
        <>
          <div className="people-grid">
            {travellers.map((person) => {
              const location = [person.homeLocation?.city, person.homeLocation?.state,
                person.homeLocation?.country].filter(Boolean).join(", ");
              const isBlocking = blockingUsername === person.username;

              return (
                <article className="person-card connect-person-card" key={person.username}>
                  <div className="person-cover connect-person-cover" />
                  <div className="person-avatar connect-person-avatar">
                    {person.avatarUrl ? <img src={person.avatarUrl}
                      alt={`${person.displayName}'s profile`} loading="lazy" />
                      : <span>{getInitials(person.displayName)}</span>}
                  </div>
                  <div className="person-content">
                    <h3>{person.displayName}</h3>
                    <span className="muted">@{person.username}</span>
                    {location && <div className="connect-location"><MapPin size={14} /><span>{location}</span></div>}
                    {person.bio && <p>{person.bio}</p>}
                    {person.travelStyle && <div className="person-tags"><span className="chip">{person.travelStyle}</span></div>}
                    {person.interests.length > 0 && (
                      <div className="person-tags">
                        {person.interests.slice(0, 4).map((interest) => <span className="chip" key={interest}>{interest}</span>)}
                        {person.interests.length > 4 && <span className="chip">+{person.interests.length - 4}</span>}
                      </div>
                    )}
                    {person.languages.length > 0 && <p className="connect-languages">Languages: {person.languages.join(", ")}</p>}
                    <div className="person-bottom connect-person-bottom">
                      <Link className="button button-outline"
                        href={`/profile/${encodeURIComponent(person.username)}`}>View profile</Link>
                      {user && (
                        <button className="button button-danger-outline" type="button"
                          disabled={isBlocking || authLoading} onClick={() => void handleBlock(person)}>
                          {isBlocking ? <LoaderCircle className="connect-spinner" size={14} /> : <ShieldBan size={15} />}
                          {isBlocking ? "Blocking…" : "Block"}
                        </button>
                      )}
                      <button className="button button-outline" type="button" disabled>
                        <Heart size={15} /> Connect soon
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <nav className="connect-pagination" aria-label="Traveller results pages">
              <button className="button button-outline" type="button" disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}>
                <ChevronLeft size={16} /> Previous
              </button>
              <span>Page {meta.page} of {meta.totalPages}</span>
              <button className="button button-outline" type="button"
                disabled={page >= meta.totalPages || loading}
                onClick={() => setPage((current) => Math.min(meta.totalPages, current + 1))}>
                Next <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </>
      )}

      <div className="notice">
        <Users size={18} />
        <span>Only public traveller profiles appear in discovery. Unlisted profiles remain accessible through their direct profile links, but are not included here.</span>
      </div>
    </div>
  );
}
