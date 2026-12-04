import { Injectable, NotFoundException } from "@nestjs/common";
import { AccountStatus, Prisma, ProfileVisibility } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const publicProfileSelect = {
  username: true,
  displayName: true,
  avatarUrl: true,
  bio: true,
  homeCity: true,
  homeState: true,
  homeCountry: true,
  travelStyle: true,
  interests: true,
  languages: true,
} satisfies Prisma.ProfileSelect;

@Injectable()
export class PublicProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicProfile(username: string) {
    const profile = await this.prisma.profile.findFirst({
      where: {
        username: {
          equals: username.trim(),
          mode: "insensitive",
        },
        visibility: {
          in: [ProfileVisibility.PUBLIC, ProfileVisibility.UNLISTED],
        },
        user: {
          is: {
            status: AccountStatus.ACTIVE,
          },
        },
      },
      select: publicProfileSelect,
    });

    // Use the same response for missing, private, and inactive accounts so
    // this endpoint does not disclose whether a private profile exists.
    if (!profile) throw new NotFoundException("Profile not found");

    const {
      homeCity,
      homeState,
      homeCountry,
      ...publicIdentity
    } = profile;

    return {
      ...publicIdentity,
      homeLocation: {
        city: homeCity,
        state: homeState,
        country: homeCountry,
      },
    };
  }

  async discoverProfiles(query: {
    search?: string;
    city?: string;
    state?: string;
    travelStyle?: string;
    interests?: string;
    languages?: string;
    page: number;
    limit: number;
  }) {
const search = query.search?.trim();
const city = query.city?.trim();
const state = query.state?.trim();
const travelStyle = query.travelStyle?.trim();
const {
  interests,
  languages,
  page,
  limit,
} = query;

    const interestList = interests
      ?.split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const languageList = languages
      ?.split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const where: Prisma.ProfileWhereInput = {
      visibility: ProfileVisibility.PUBLIC,
      user: {
        is: {
          status: AccountStatus.ACTIVE,
        },
      },
      ...(search
        ? {
            OR: [
              { username: { contains: search.trim(), mode: "insensitive" as const } },
              { displayName: { contains: search.trim(), mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(city
        ? { homeCity: { contains: city.trim(), mode: "insensitive" } }
        : {}),
      ...(state
        ? { homeState: { contains: state.trim(), mode: "insensitive" } }
        : {}),
      ...(travelStyle
        ? { travelStyle: { equals: travelStyle.trim(), mode: "insensitive" } }
        : {}),
      ...(interestList?.length
        ? { interests: { hasSome: interestList } }
        : {}),
      ...(languageList?.length
        ? { languages: { hasSome: languageList } }
        : {}),
    };

    const [profiles, total] = await this.prisma.$transaction([
      this.prisma.profile.findMany({
        where,
        select: publicProfileSelect,
        orderBy: [
          { displayName: "asc" },
          { username: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.profile.count({ where }),
    ]);

    return {
      data: profiles.map(({ homeCity, homeState, homeCountry, ...profile }) => ({
        ...profile,
        homeLocation: {
          city: homeCity,
          state: homeState,
          country: homeCountry,
        },
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

}
