// scripts/importTestMovies.ts
import { PrismaClient } from "@prisma/client";
import { testMovies } from "../lib/testMovies";

const prisma = new PrismaClient();

async function main() {
  console.log(`Importing ${testMovies.length} test movies...`);

  for (const movie of testMovies) {
    await prisma.movie.create({
      data: {
        title: movie.title,
        year: Number(movie.releaseDate),
        genres: movie.genres,
        imdbRating: movie.rating,
        posterPath: movie.poster,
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
