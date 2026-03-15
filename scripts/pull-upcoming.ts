/**
 * Auto-pull upcoming horror movies from TMDB into the database.
 * Default limit: 50 (override with UPCOMING_LIMIT env var).
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const TMDB_API_KEY =
  process.env.TMDB_API_KEY ||
  "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI3NmY5NWZhZTE0OTA2MjkxODM5NTE0YzMxNjhiY2NhOSIsIm5iZiI6MTc2NzY3MzgzNi4yMTksInN1YiI6IjY5NWM4ZmVjNDRhODYyMTE2N2RkMDViZCIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.c-1uL5xmQPMvlM3CA8XLdgo8HiNqMtjdB5V4h7awBuA";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const HORROR_GENRE_ID = 27;
const UPCOMING_LIMIT = Number(process.env.UPCOMING_LIMIT || "50");
const MAX_PAGES = Number(process.env.UPCOMING_MAX_PAGES || "10");

interface TMDBMovie {
  id: number;
  title: string;
  release_date: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  vote_count: number;
  genre_ids: number[];
}

interface TMDBMovieDetails {
  id: number;
  imdb_id: string | null;
  title: string;
  release_date: string;
  runtime: number | null;
  genres: { id: number; name: string }[];
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  tagline: string | null;
}

interface TMDBCredits {
  cast: { name: string; character: string; profile_path: string | null }[];
  crew: { name: string; job: string }[];
}

interface TMDBVideos {
  results: { key: string; site: string; type: string }[];
}

async function fetchTMDB<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${TMDB_BASE_URL}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${TMDB_API_KEY}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`TMDB API error: ${response.status}`);
  }

  return response.json();
}

async function discoverUpcomingHorror(page: number): Promise<TMDBMovie[]> {
  const today = new Date().toISOString().split("T")[0];
  const futureDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];
  const queryString = new URLSearchParams({
    with_genres: HORROR_GENRE_ID.toString(),
    "primary_release_date.gte": today,
    "primary_release_date.lte": futureDate,
    sort_by: "primary_release_date.asc",
    include_adult: "false",
    language: "en-US",
    page: String(page),
  }).toString();

  const data = await fetchTMDB<{ results: TMDBMovie[] }>(
    `/discover/movie?${queryString}`
  );
  return data.results || [];
}

async function getMovieDetails(tmdbId: number): Promise<TMDBMovieDetails> {
  return fetchTMDB<TMDBMovieDetails>(`/movie/${tmdbId}?language=en-US`);
}

async function getMovieCredits(tmdbId: number): Promise<TMDBCredits> {
  return fetchTMDB<TMDBCredits>(`/movie/${tmdbId}/credits?language=en-US`);
}

async function getMovieVideos(tmdbId: number): Promise<TMDBVideos> {
  return fetchTMDB<TMDBVideos>(`/movie/${tmdbId}/videos?language=en-US`);
}

async function importMovie(
  tmdbId: number
): Promise<{ success: boolean; title: string; reason?: string }> {
  try {
    const existing = await prisma.movie.findFirst({
      where: { tmdbId },
    });

    if (existing) {
      return { success: false, title: existing.title, reason: "already exists" };
    }

    const [details, credits, videos] = await Promise.all([
      getMovieDetails(tmdbId),
      getMovieCredits(tmdbId),
      getMovieVideos(tmdbId),
    ]);

    const trailer = videos.results?.find(
      (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
    );

    const director =
      credits.crew?.find((c) => c.job === "Director")?.name || null;
    const topCast =
      credits.cast?.slice(0, 4).map((c) => ({
        name: c.name,
        character: c.character,
        profilePath: c.profile_path,
      })) || [];

    const year = details.release_date
      ? parseInt(details.release_date.split("-")[0])
      : null;
    const releaseDate = details.release_date
      ? new Date(details.release_date)
      : null;

    await prisma.movie.create({
      data: {
        title: details.title,
        year,
        releaseDate,
        description: details.overview || null,
        tagline: details.tagline || null,
        tmdbId: details.id,
        imdbId: details.imdb_id || null,
        posterPath: details.poster_path,
        backdropPath: details.backdrop_path,
        trailerKey: trailer?.key || null,
        tmdbRating: details.vote_average || null,
        tmdbVotes: details.vote_count || null,
        runtime: details.runtime || null,
        genres: details.genres?.map((g) => g.name).join(", ") || null,
        director,
        cast: JSON.stringify(topCast),
      },
    });

    return { success: true, title: details.title };
  } catch (error) {
    return { success: false, title: `TMDB ID ${tmdbId}`, reason: String(error) };
  }
}

async function main(): Promise<void> {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  Upcoming Horror Auto-Pull`);
  console.log(`  Target: ${UPCOMING_LIMIT} movies`);
  console.log(`${"=".repeat(60)}\n`);

  const stats = {
    fetched: 0,
    imported: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const upcoming: TMDBMovie[] = [];
    const seen = new Set<number>();

    for (let page = 1; page <= MAX_PAGES; page++) {
      if (upcoming.length >= UPCOMING_LIMIT) break;
      const pageResults = await discoverUpcomingHorror(page);
      if (!pageResults.length) break;
      for (const movie of pageResults) {
        if (seen.has(movie.id)) continue;
        seen.add(movie.id);
        upcoming.push(movie);
        if (upcoming.length >= UPCOMING_LIMIT) break;
      }
    }

    stats.fetched = upcoming.length;
    console.log(`📡 Found ${stats.fetched} upcoming horror movies from TMDB`);

    console.log(`\n🎬 Importing...`);
    let processed = 0;
    for (const movie of upcoming) {
      processed++;
      const result = await importMovie(movie.id);
      if (result.success) {
        stats.imported++;
        console.log(`   ✅ [${processed}/${stats.fetched}] ${result.title}`);
      } else if (result.reason === "already exists") {
        stats.skipped++;
        if (processed % 10 === 0) {
          process.stdout.write(
            `\r   ⏭️  [${processed}/${stats.fetched}] Checking existing movies...`
          );
        }
      } else {
        stats.failed++;
        console.log(
          `   ❌ [${processed}/${stats.fetched}] ${result.title} - ${result.reason}`
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 120));
    }

    const totalMovies = await prisma.movie.count();
    console.log(`\n${"=".repeat(60)}`);
    console.log(`  ✅ Auto-pull complete`);
    console.log(`${"=".repeat(60)}`);
    console.log(`  📊 Results:`);
    console.log(`     - Checked: ${stats.fetched} movies from TMDB`);
    console.log(`     - New imports: ${stats.imported} movies`);
    console.log(`     - Already existed: ${stats.skipped} movies`);
    console.log(`     - Failed: ${stats.failed} movies`);
    console.log(`     - Total in database: ${totalMovies} movies`);
    console.log(`${"=".repeat(60)}\n`);
  } catch (error) {
    console.error(`\n❌ Error:`, error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
