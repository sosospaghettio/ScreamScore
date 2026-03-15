// scripts/importTestMovies.ts
import { PrismaClient } from "@prisma/client";
import { getTestMovies } from "../lib/testMovies";

const prisma = new PrismaClient();

async function main() {
  const testMovies = await getTestMovies();
  console.log(`Importing ${testMovies.length} test movies...`);

  for (const movie of testMovies) {
    await prisma.movie.upsert({
      where: { tmdbId: movie.tmdbId ?? -1 },
      update: {
        title: movie.title,
        year: movie.year ?? null,
        releaseDate: movie.releaseDate ?? null,
        description: movie.description ?? null,
        tagline: movie.tagline ?? null,
        runtime: movie.runtime ?? null,
        imdbId: movie.imdbId ?? null,
        posterPath: movie.posterPath ?? null,
        backdropPath: movie.backdropPath ?? null,
        trailerKey: movie.trailerKey ?? null,
        genres: movie.genres ?? null,
        director: movie.director ?? null,
        cast: movie.cast ?? null,
        tmdbRating: movie.tmdbRating ?? null,
        tmdbVotes: movie.tmdbVotes ?? null,
        imdbRating: movie.imdbRating ?? null,
        imdbVotes: movie.imdbVotes ?? null,
      },
      create: {
        title: movie.title,
        year: movie.year ?? null,
        releaseDate: movie.releaseDate ?? null,
        description: movie.description ?? null,
        tagline: movie.tagline ?? null,
        runtime: movie.runtime ?? null,
        tmdbId: movie.tmdbId ?? null,
        imdbId: movie.imdbId ?? null,
        posterPath: movie.posterPath ?? null,
        backdropPath: movie.backdropPath ?? null,
        trailerKey: movie.trailerKey ?? null,
        genres: movie.genres ?? null,
        director: movie.director ?? null,
        cast: movie.cast ?? null,
        tmdbRating: movie.tmdbRating ?? null,
        tmdbVotes: movie.tmdbVotes ?? null,
        imdbRating: movie.imdbRating ?? null,
        imdbVotes: movie.imdbVotes ?? null,
      },
    });
  }

  console.log("✅ Test movies imported successfully");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
