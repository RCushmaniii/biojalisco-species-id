import { db } from "@/lib/db";
import { observations } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { ObservationList } from "@/components/observation-list";
import { T } from "@/components/t";
import { DashboardStats } from "@/components/dashboard-stats";
import { ContributionBanner } from "@/components/contribution-banner";
import Link from "next/link";
import { CameraIcon } from "@/components/icons";
import { getImageUrl } from "@/lib/blob";
import type { Observation } from "@/lib/types";

async function getAuthUserId(): Promise<string | null> {
  try {
    const { auth } = await import("@clerk/nextjs/server");
    const { userId } = await auth();
    return userId;
  } catch {
    return null;
  }
}

const NOTABLE_STATUSES = new Set([
  "near threatened",
  "nt",
  "vulnerable",
  "vu",
  "endangered",
  "en",
  "critically endangered",
  "cr",
  "extinct in the wild",
  "ew",
]);

export default async function DashboardPage() {
  const userId = await getAuthUserId();

  if (!userId || !process.env.DATABASE_URL) {
    redirect("/");
  }

  const rows = await db
    .select()
    .from(observations)
    .where(eq(observations.userId, userId))
    .orderBy(desc(observations.createdAt))
    .limit(50);

  const obs: Observation[] = rows.map((r) => ({
    ...r,
    imageUrl: getImageUrl(r.imageUrl),
    taxonomy: r.taxonomy as Observation["taxonomy"],
    ecology: r.ecology as Observation["ecology"],
    geography: r.geography as Observation["geography"],
    conservation: r.conservation as Observation["conservation"],
    similarSpecies: r.similarSpecies as Observation["similarSpecies"],
    imageOrientation: r.imageOrientation as Observation["imageOrientation"],
    locationInfo: r.locationInfo as Observation["locationInfo"],
    imageMetadata: r.imageMetadata as Observation["imageMetadata"],
    gpsSource: r.gpsSource as Observation["gpsSource"],
    elevation: r.elevation,
    environmentNotes: r.environmentNotes,
    gbif: r.gbif as Observation["gbif"],
    enciclovida: r.enciclovida as Observation["enciclovida"],
    status: r.status as Observation["status"],
    reviewerNotes: r.reviewerNotes,
    reviewedBy: r.reviewedBy,
    reviewedAt: r.reviewedAt,
    originalAiIdentification:
      r.originalAiIdentification as Observation["originalAiIdentification"],
    identifiedAt: r.identifiedAt,
    createdAt: r.createdAt,
  }));

  // Compute stats
  const uniqueSpeciesSet = new Set(
    obs.filter((o) => o.scientificName).map((o) => o.scientificName),
  );
  const conservationNotable = obs.filter((o) => {
    const status = o.conservation?.iucn_status?.toLowerCase() ?? "";
    return NOTABLE_STATUSES.has(status);
  }).length;
  const latestSpecies = obs[0]?.commonName ?? obs[0]?.scientificName ?? null;

  return (
    <>
      <div className="header">
        <h1>
          <span className="accent">
            <T en="Your" es="Tu" />
          </span>{" "}
          <T en="Dashboard" es="panel" />
        </h1>
      </div>

      <div className="dashboard-content">
        <DashboardStats
          totalObservations={obs.length}
          uniqueSpecies={uniqueSpeciesSet.size}
          conservationNotable={conservationNotable}
        />

        {obs.length > 0 ? (
          <>
            <ContributionBanner
              totalObservations={obs.length}
              latestSpecies={latestSpecies}
            />
            <div className="dashboard-cta">
              <Link href="/identify" className="btn btn-primary hero-btn">
                <CameraIcon />
                <T en="Identify Another" es="Identificar otra" />
              </Link>
            </div>
            <ObservationList observations={obs} from="dashboard" />
          </>
        ) : (
          <DashboardEmpty />
        )}
      </div>
    </>
  );
}

function DashboardEmpty() {
  return (
    <div className="dashboard-empty">
      <div className="dashboard-empty-card">
        <h2>
          <T en="Ready to Start" es="Todo listo para empezar" />
        </h2>
        <p>
          <T
            en="Your observation log is empty. Head out into the field, snap a photo of any vertebrate animal, and BioJalisco will identify it and check the name against GBIF and CONABIO."
            es="Tu registro de observaciones está vacío. Sal al campo, toma una foto de cualquier animal vertebrado y BioJalisco lo identificará y cotejará el nombre con GBIF y CONABIO."
          />
        </p>
        <Link href="/identify" className="btn btn-primary hero-btn">
          <CameraIcon />
          <T
            en="Make Your First Identification"
            es="Haz tu primera identificación"
          />
        </Link>
      </div>
      <div className="dashboard-empty-tips">
        <h3>
          <T en="Tips for Best Results" es="Consejos para mejores resultados" />
        </h3>
        <ul>
          <li>
            <T
              en="Photograph the animal clearly — the closer and sharper, the better"
              es="Fotografía al animal con claridad — entre más cerca y más nítido, mejor"
            />
          </li>
          <li>
            <T
              en="Include the full body when possible, not just a partial view"
              es="Incluye el cuerpo completo cuando sea posible, no solo una parte"
            />
          </li>
          <li>
            <T
              en="Natural lighting works best — avoid heavy shadows or flash glare"
              es="La luz natural funciona mejor — evita sombras fuertes o el reflejo del flash"
            />
          </li>
          <li>
            <T
              en="Enable location services for automatic geotagging"
              es="Activa la ubicación para registrar el lugar automáticamente"
            />
          </li>
        </ul>
      </div>
    </div>
  );
}
