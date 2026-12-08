import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Armchair,
  ArrowRight,
  CalendarDays,
  DoorOpen,
  Hammer,
  Map,
  MapPin,
  MoveUpRight,
  UserCheck,
  Video,
} from "lucide-react";
import { prisma } from "@virtual-office/db";
import { RoomDataSchema } from "@virtual-office/shared";
import { getCurrentUser } from "@/lib/auth";
import { officeLocationPath } from "@/lib/office-link";
import { LogoutButton } from "@/components/logout-button";
import { RoomMapPreview } from "@/components/room-map-preview";
import officeMark from "./icon.svg";
import styles from "./home.module.css";

const roomOrder = [{ isLobby: "desc" }, { createdAt: "asc" }] as const;

async function getHomeContext(userId: string) {
  try {
    const [rooms, activeEvent, claimedDesk] = await Promise.all([
      prisma.room.findMany({
        orderBy: [...roomOrder],
        take: 6,
        select: { id: true, slug: true, name: true, isLobby: true, publishedVersionId: true },
      }),
      prisma.spaceEvent.findFirst({
        where: { isActive: true },
        orderBy: { startsAt: "asc" },
        select: { title: true },
      }),
      prisma.deskAssignment.findFirst({
        where: { userId },
        select: { deskId: true },
      }),
    ]);

    return { rooms, activeEvent, claimedDesk };
  } catch {
    return { rooms: [], activeEvent: null, claimedDesk: null };
  }
}

async function getPublishedPreview(slug?: string) {
  try {
    const room = await prisma.room.findFirst({
      where: { slug, publishedVersionId: { not: null } },
      orderBy: [...roomOrder],
      select: { slug: true, name: true, publishedVersion: { select: { data: true } } },
    });
    if (!room?.publishedVersion) return null;

    const parsed = RoomDataSchema.safeParse(room.publishedVersion.data);
    return parsed.success ? { slug: room.slug, name: room.name, data: parsed.data } : null;
  } catch {
    return null;
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ denah?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { denah } = await searchParams;
  const selectedSlug = typeof denah === "string" && denah ? denah : undefined;
  const [{ rooms, activeEvent, claimedDesk }, selectedPreview] = await Promise.all([
    getHomeContext(user.id),
    getPublishedPreview(selectedSlug),
  ]);
  const preview = selectedPreview ?? (selectedSlug ? await getPublishedPreview() : null);
  const canEditStudio = user.role === "ADMIN" || user.role === "MAPMAKER";
  const isAdmin = user.role === "ADMIN";
  const initial = user.displayName.trim().charAt(0).toUpperCase() || "U";

  const aspectRatio = preview ? preview.data.size.w / preview.data.size.h : 1;
  const mapWidth = Math.max(1, Math.round(Math.min(780, 500 * aspectRatio)));
  const mapHeight = Math.max(1, Math.round(Math.min(500, 780 / aspectRatio)));
  const entrance = preview?.data.spawns[0];
  const showEntrance = Boolean(
    preview && entrance && entrance.x < preview.data.size.w && entrance.y < preview.data.size.h,
  );

  const markedZones = preview
    ? preview.data.zones
        .filter((zone) =>
          zone.name?.trim() &&
          zone.x + zone.w <= preview.data.size.w &&
          zone.y + zone.h <= preview.data.size.h,
        )
        .slice(0, 4)
    : [];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand}>
            <Image src={officeMark} width={38} height={38} alt="" />
            <span>Virtual Office</span>
          </Link>
          <div className={styles.account}>
            <div className={styles.profile}>
              <span className={styles.avatar} aria-hidden="true">{initial}</span>
              <span>
                <strong>{user.displayName}</strong>
                <small>{user.role}</small>
              </span>
            </div>
            <LogoutButton className={styles.logout} />
          </div>
        </div>
      </header>

      <main className={styles.layout}>
        <section className={styles.welcome} aria-labelledby="home-title">
          <h1 id="home-title">
            <span>Selamat datang,</span>
            <span>{user.displayName}</span>
          </h1>
          <p>Masuk ke kantor untuk menyapa tim, bergabung ke rapat, atau bekerja dari meja Anda.</p>

          <div className={styles.actions}>
            <Link href="/office" className={styles.enter}>
              <DoorOpen size={20} aria-hidden="true" />
              Masuk ke kantor
              <ArrowRight size={17} className={styles.actionArrow} aria-hidden="true" />
            </Link>
            <Link href="/meetings" className={styles.secondary}>
              <Video size={17} aria-hidden="true" />
              Rapat daring
            </Link>
            <Link href="/events" className={styles.secondary}>
              <CalendarDays size={17} aria-hidden="true" />
              Acara &amp; agenda
            </Link>
          </div>
        </section>

        {rooms.length > 0 && (
          <section className={styles.rooms} aria-labelledby="home-rooms">
            <div className={styles.roomsHeading}>
              <h2 id="home-rooms">Ruangan kantor</h2>
              <span>{rooms.length} ruangan</span>
            </div>
            <ul className={styles.roomList}>
              {rooms.map((room) => (
                <li key={room.id} className={styles.roomRow} data-selected={preview?.slug === room.slug}>
                  <Link
                    href={officeLocationPath(room.slug)}
                    className={styles.roomLink}
                    aria-label={`Masuk ke ${room.name}`}
                  >
                    <span className={styles.roomIcon}>
                      {room.isLobby ? <DoorOpen size={18} aria-hidden="true" /> : <MapPin size={18} aria-hidden="true" />}
                    </span>
                    <span className={styles.roomName}>{room.name}</span>
                    <ArrowRight size={16} className={styles.roomArrow} aria-hidden="true" />
                  </Link>
                  {room.publishedVersionId && (
                    <Link
                      href={{ pathname: "/", query: { denah: room.slug }, hash: "denah-kantor" }}
                      className={styles.roomMapLink}
                      aria-current={preview?.slug === room.slug ? "true" : undefined}
                      aria-label={`Lihat denah ${room.name}`}
                    >
                      <Map size={15} aria-hidden="true" />
                      Denah
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <figure id="denah-kantor" className={styles.preview}>
          <figcaption className={styles.caption}>
            <div>
              <p><Map size={15} aria-hidden="true" /> Denah kantor</p>
              {preview && <h2>{preview.name}</h2>}
            </div>
            {preview && (
              <Link
                href={officeLocationPath(preview.slug)}
                className={styles.previewEnter}
                aria-label={`Buka ruangan ${preview.name}`}
              >
                <span>Buka ruangan</span>
                <MoveUpRight size={17} aria-hidden="true" />
              </Link>
            )}
          </figcaption>
          <div className={styles.mapFrame}>
            {preview ? (
              <div className={styles.mapPlot} style={{ width: mapWidth }}>
                <RoomMapPreview
                  data={preview.data}
                  width={mapWidth}
                  height={mapHeight}
                  label={`Denah pixel art ${preview.name}${showEntrance ? " dengan penanda titik masuk" : ""}`}
                  className={styles.mapCanvas}
                  showEntrance={showEntrance}
                />
                {markedZones.map((zone, index) => (
                  <span
                    key={zone.id}
                    className={styles.zonePin}
                    aria-hidden="true"
                    style={{
                      left: `${(zone.x + zone.w / 2) * 100 / preview.data.size.w}%`,
                      top: `${(zone.y + zone.h / 2) * 100 / preview.data.size.h}%`,
                    }}
                  >
                    {index + 1}
                  </span>
                ))}
              </div>
            ) : (
              <p className={styles.noPreview}>Pratinjau denah belum tersedia.</p>
            )}
          </div>
          {(showEntrance || markedZones.length > 0) && (
            <ul className={styles.mapKey} aria-label="Penanda denah">
              {showEntrance && (
                <li>
                  <ArrowRight size={13} className={styles.entranceKey} aria-hidden="true" />
                  Titik masuk
                </li>
              )}
              {markedZones.map((zone, index) => (
                <li key={zone.id}>
                  <span className={styles.zoneKey}>{index + 1}</span>
                  {zone.name?.trim()}
                </li>
              ))}
            </ul>
          )}
        </figure>

        <div className={styles.details}>
          <dl className={styles.summary}>
            <div>
              <dt><Armchair size={18} aria-hidden="true" /> Meja pribadi</dt>
              <dd>{claimedDesk ? `Meja ${claimedDesk.deskId}` : "Belum diklaim"}</dd>
            </div>
            {activeEvent && (
              <div>
                <dt><CalendarDays size={18} aria-hidden="true" /> Acara aktif</dt>
                <dd><Link href="/events">{activeEvent.title}</Link></dd>
              </div>
            )}
          </dl>

          {canEditStudio && (
            <nav className={styles.management} aria-label="Pengelolaan kantor">
              <Link href="/studio" className={styles.secondary}>
                <Hammer size={17} aria-hidden="true" />
                Studio ruangan
              </Link>
              {isAdmin && (
                <Link href="/admin/users" className={styles.secondary}>
                  <UserCheck size={17} aria-hidden="true" />
                  Kelola pengguna
                </Link>
              )}
            </nav>
          )}
        </div>
      </main>

      <footer className={styles.shortcuts}>
        Pintasan peta <kbd>WASD</kbd> untuk bergerak, <kbd>Ctrl/Cmd + K</kbd> untuk mencari,
        dan <kbd>X</kbd> untuk berinteraksi.
      </footer>
    </div>
  );
}
