export interface CatalogSong {
  id: string;
  title: string;
  artist: string;
  genre: string;
  duet: boolean;
  /** Si se conoce un video de karaoke con letra verificado, se fija acá y no se busca. */
  videoId?: string;
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

type Row = [title: string, artist: string, genre: string, videoId?: string];

const build = (rows: Row[], duet: boolean): CatalogSong[] =>
  rows.map(([title, artist, genre, videoId]) => ({ id: slug(`${artist}-${title}`), title, artist, genre, duet, videoId }));

/**
 * Canciones populares para karaoke. No guardan un video: el servidor busca el mejor video con letra
 * («<artista> <título> karaoke», priorizando canales de karaoke) y lo cachea. Para fijar uno, agregar el videoId.
 */
const SOLO: Row[] = [
  ['Bohemian Rhapsody', 'Queen', 'Rock'],
  ["Don't Stop Believin'", 'Journey', 'Rock'],
  ["Livin' on a Prayer", 'Bon Jovi', 'Rock'],
  ["Sweet Child o' Mine", "Guns N' Roses", 'Rock'],
  ['Wonderwall', 'Oasis', 'Rock'],
  ['Hotel California', 'Eagles', 'Rock'],
  ['Zombie', 'The Cranberries', 'Rock'],
  ['Dancing Queen', 'ABBA', 'Pop'],
  ['Billie Jean', 'Michael Jackson', 'Pop'],
  ['Girls Just Want to Have Fun', 'Cyndi Lauper', 'Pop'],
  ['Rolling in the Deep', 'Adele', 'Pop'],
  ['Shape of You', 'Ed Sheeran', 'Pop'],
  ['Uptown Funk', 'Bruno Mars', 'Pop'],
  ['I Will Survive', 'Gloria Gaynor', 'Disco'],
  ['Someone Like You', 'Adele', 'Baladas'],
  ['Perfect', 'Ed Sheeran', 'Baladas'],
  ['My Way', 'Frank Sinatra', 'Clásicos'],
  ['Sweet Caroline', 'Neil Diamond', 'Clásicos'],
  ['La Bamba', 'Ritchie Valens', 'Clásicos'],
  ['Take Me Home, Country Roads', 'John Denver', 'Country'],
  ['No Woman No Cry', 'Bob Marley', 'Reggae'],
  ['De Música Ligera', 'Soda Stereo', 'Rock nacional'],
  ['Persiana Americana', 'Soda Stereo', 'Rock nacional'],
  ['Tren al Sur', 'Los Prisioneros', 'Rock nacional'],
  ['Ji Ji Ji', 'Patricio Rey y sus Redonditos de Ricota', 'Rock nacional'],
  ['Ni Tú Ni Nadie', 'Alaska y Dinarama', 'Rock nacional'],
  ['Crimen', 'Gustavo Cerati', 'Baladas'],
  ['Corazón Partío', 'Alejandro Sanz', 'Baladas'],
  ['Color Esperanza', 'Diego Torres', 'Pop latino'],
  ['La Camisa Negra', 'Juanes', 'Pop latino'],
  ['Bailando', 'Enrique Iglesias', 'Pop latino'],
  ['Ciega, Sordomuda', 'Shakira', 'Pop latino'],
  ['Despacito', 'Luis Fonsi', 'Reggaeton'],
  ['Gasolina', 'Daddy Yankee', 'Reggaeton'],
  ['Vivir Mi Vida', 'Marc Anthony', 'Salsa'],
  ['La Vida Es Un Carnaval', 'Celia Cruz', 'Salsa'],
  ['Oye Como Va', 'Santana', 'Salsa'],
  ['Cómo Te Voy a Olvidar', 'Los Ángeles Azules', 'Cumbia'],
  ['Quién Se Tomó Todo el Vino', 'La Mona Jiménez', 'Cuarteto'],
];

const DUETS: Row[] = [
  ['Shallow', 'Lady Gaga & Bradley Cooper', 'Pop'],
  ['Islands in the Stream', 'Dolly Parton & Kenny Rogers', 'Country'],
  ["Don't Go Breaking My Heart", 'Elton John & Kiki Dee', 'Pop'],
  ['Endless Love', 'Diana Ross & Lionel Richie', 'Baladas'],
  ['I Got You Babe', 'Sonny & Cher', 'Clásicos'],
  ["You're the One That I Want", 'John Travolta & Olivia Newton-John', 'Clásicos'],
  ['Summer Nights', 'Grease', 'Clásicos'],
  ["(I've Had) The Time of My Life", 'Bill Medley & Jennifer Warnes', 'Baladas'],
  ['Under Pressure', 'Queen & David Bowie', 'Rock'],
  ["Ain't No Mountain High Enough", 'Marvin Gaye & Tammi Terrell', 'Clásicos'],
  ["Somethin' Stupid", 'Frank & Nancy Sinatra', 'Clásicos'],
  ['Perfect Duet', 'Ed Sheeran & Beyoncé', 'Baladas'],
  ['La Tortura', 'Shakira & Alejandro Sanz', 'Pop latino'],
  ['Mi Persona Favorita', 'Alejandro Sanz & Camila Cabello', 'Pop latino'],
  ['Danza Kuduro', 'Don Omar & Lucenzo', 'Reggaeton'],
  ['Ella y Yo', 'Aventura & Don Omar', 'Reggaeton'],
];

export const CATALOG: readonly CatalogSong[] = [...build(SOLO, false), ...build(DUETS, true)];

export const catalogById = (id: string): CatalogSong | undefined => CATALOG.find((s) => s.id === id);

export const catalogLabel = (s: CatalogSong): string => `${s.artist} - ${s.title}`;

/** Géneros presentes en el catálogo, en orden alfabético. */
export const catalogGenres = (duet: boolean): string[] =>
  [...new Set(CATALOG.filter((s) => s.duet === duet).map((s) => s.genre))].sort((a, b) => a.localeCompare(b, 'es'));
