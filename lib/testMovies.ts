import { cache } from "react";
import type { Rating } from "@prisma/client";
import type { MovieWithAverages } from "./movies";
import {
  getBackdropUrl,
  getFullMovieData,
  getMovieCredits,
  getPosterUrl,
  getProfileUrl,
  getYouTubeEmbedUrl,
} from "./tmdb";

export type TestMovie = MovieWithAverages & { category: string };

type TestMovieSeed = {
  tmdbId: number;
  category: string;
};

const testMovieSeeds: TestMovieSeed[] = [
  { tmdbId: 138843, category: "Supernatural & Mystery" }, // The Conjuring (2013)
  { tmdbId: 49018, category: "Supernatural & Mystery" }, // Insidious (2010)
  { tmdbId: 397243, category: "Supernatural & Mystery" }, // The Autopsy of Jane Doe (2016)
  { tmdbId: 82507, category: "Supernatural & Mystery" }, // Sinister (2012)
  { tmdbId: 23827, category: "Supernatural & Mystery" }, // Paranormal Activity (2007)
  { tmdbId: 493922, category: "Supernatural & Mystery" }, // Hereditary (2018)
  { tmdbId: 530385, category: "Supernatural & Mystery" }, // Midsommar (2019)
  { tmdbId: 270303, category: "Supernatural & Mystery" }, // It Follows (2014)
  { tmdbId: 13207, category: "Slashers & Thrillers" }, // The Texas Chainsaw Massacre (1974)
  { tmdbId: 948, category: "Slashers & Thrillers" }, // Halloween (1978)
  { tmdbId: 9532, category: "Slashers & Thrillers" }, // Final Destination (2000)
  { tmdbId: 176, category: "Slashers & Thrillers" }, // Saw (2004)
  { tmdbId: 4488, category: "Slashers & Thrillers" }, // Friday the 13th (1980)
  { tmdbId: 377, category: "Slashers & Thrillers" }, // A Nightmare on Elm Street (1984)
  { tmdbId: 10585, category: "Slashers & Thrillers" }, // Child's Play (1988)
];

const buildTestMovie = async (seed: TestMovieSeed): Promise<TestMovie | null> => {
  try {
    const [details, credits] = await Promise.all([
      getFullMovieData(seed.tmdbId),
      getMovieCredits(seed.tmdbId),
    ]);

    const castPayload = credits.cast.slice(0, 6).map((member) => ({
      name: member.name,
      character: member.character,
      profilePath: member.profile_path,
    }));
    const director = credits.crew.find((member) => member.job === "Director")?.name ?? null;

    const createdAt = new Date();

    return {
      id: `tmdb-${seed.tmdbId}`,
      createdAt,
      updatedAt: createdAt,
      title: details.title,
      year: details.year,
      releaseDate: details.releaseDate,
      description: details.description,
      tagline: details.tagline ?? null,
      runtime: details.runtime ?? null,
      tmdbId: details.tmdbId,
      imdbId: details.imdbId ?? null,
      posterPath: details.posterPath,
      backdropPath: details.backdropPath,
      trailerKey: details.trailerKey ?? null,
      genres: details.genres ?? null,
      director,
      cast: JSON.stringify(castPayload),
      tmdbRating: details.tmdbRating ?? null,
      tmdbVotes: details.tmdbVotes ?? null,
      imdbRating: details.tmdbRating ?? null,
      imdbVotes: details.tmdbVotes ?? null,
      ratings: [] as Rating[],
      averages: { scream: 0, psychological: 0, suspense: 0, spookScore: 0 },
      posterUrl: getPosterUrl(details.posterPath),
      backdropUrl: getBackdropUrl(details.backdropPath),
      trailerUrl: getYouTubeEmbedUrl(details.trailerKey),
      parsedCast: castPayload.map((member) => ({
        ...member,
        profileUrl: getProfileUrl(member.profilePath ?? null),
      })),
      category: seed.category,
    };
  } catch (error) {
    console.error(`[testMovies] Failed to fetch TMDB ${seed.tmdbId}`, error);
    return null;
  }
};

export const getTestMovies = cache(async (): Promise<TestMovie[]> => {
  const results = await Promise.all(testMovieSeeds.map(buildTestMovie));
  return results.filter((movie): movie is TestMovie => Boolean(movie));
});

export const getTestMovieById = cache(async (id: string): Promise<TestMovie | null> => {
  const tmdbId = id.startsWith("tmdb-") ? Number(id.replace("tmdb-", "")) : Number(id);
  const seed = testMovieSeeds.find((candidate) => candidate.tmdbId === tmdbId);
  if (!seed) return null;
  return buildTestMovie(seed);
});
