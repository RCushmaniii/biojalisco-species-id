import type { Metadata } from "next";
import { db } from "@/lib/db";
import { observations } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PublicNav } from "@/components/public-nav";
import { SiteFooter } from "@/components/site-footer";
import { BackLink } from "@/components/back-link";
import { ObservationDetail } from "@/components/observation-detail";
import { getImageUrl } from "@/lib/blob";
import type { Observation } from "@/lib/types";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  if (!isUuid(id)) {
    return { title: "Observation Not Found" };
  }

  if (!process.env.DATABASE_URL) {
    return { title: "Observation" };
  }

  try {
    const rows = await db
      .select({
        commonName: observations.commonName,
        scientificName: observations.scientificName,
        description: observations.description,
        imageUrl: observations.imageUrl,
      })
      .from(observations)
      .where(and(eq(observations.id, id), eq(observations.status, "approved")))
      .limit(1);

    if (rows.length === 0) {
      return { title: "Observation Not Found" };
    }

    const row = rows[0];
    const title = row.commonName
      ? `${row.commonName}${row.scientificName ? ` (${row.scientificName})` : ""}`
      : "Species Observation";
    const description =
      row.description ||
      `Species observation identified by BioJalisco AI pipeline and verified against GBIF, iNaturalist, and CONABIO databases.`;

    return {
      title,
      description,
      alternates: {
        canonical: `/observations/${id}`,
        languages: {
          en: `/observations/${id}`,
          es: `/observations/${id}`,
          "x-default": `/observations/${id}`,
        },
      },
      openGraph: {
        title: `${title} — BioJalisco`,
        description,
        images: row.imageUrl
          ? [
              {
                url: getImageUrl(row.imageUrl),
                width: 1200,
                height: 630,
                alt: title,
              },
            ]
          : undefined,
      },
    };
  } catch {
    return { title: "Observation" };
  }
}

export default async function PublicObservationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const { from } = await searchParams;

  // A malformed id can never match a row. Without this check it reaches
  // Postgres, the uuid comparison throws, and the visitor gets a 500.
  if (!isUuid(id) || !process.env.DATABASE_URL) {
    notFound();
  }

  const rows = await db
    .select()
    .from(observations)
    .where(and(eq(observations.id, id), eq(observations.status, "approved")))
    .limit(1);

  if (rows.length === 0) {
    notFound();
  }

  const row = rows[0];
  const observation: Observation = {
    ...row,
    // Public page: account ids are internal and unused here, so they are
    // blanked before the data is serialized into the HTML.
    userId: "",
    imageBlobPathname: null,
    imageUrl: getImageUrl(row.imageUrl),
    taxonomy: row.taxonomy as Observation["taxonomy"],
    ecology: row.ecology as Observation["ecology"],
    geography: row.geography as Observation["geography"],
    conservation: row.conservation as Observation["conservation"],
    similarSpecies: row.similarSpecies as Observation["similarSpecies"],
    imageOrientation: row.imageOrientation as Observation["imageOrientation"],
    locationInfo: row.locationInfo as Observation["locationInfo"],
    imageMetadata: row.imageMetadata as Observation["imageMetadata"],
    gpsSource: row.gpsSource as Observation["gpsSource"],
    elevation: row.elevation,
    environmentNotes: row.environmentNotes,
    status: row.status as Observation["status"],
    reviewerNotes: row.reviewerNotes,
    reviewedBy: null,
    reviewedAt: row.reviewedAt,
    originalAiIdentification:
      row.originalAiIdentification as Observation["originalAiIdentification"],
    identifiedAt: row.identifiedAt,
    createdAt: row.createdAt,
  };

  return (
    <>
      <PublicNav />

      <div style={{ width: "100%", maxWidth: "520px", padding: "0 1.25rem" }}>
        <BackLink from={from} />
      </div>
      <ObservationDetail observation={observation} />

      <SiteFooter />
    </>
  );
}
