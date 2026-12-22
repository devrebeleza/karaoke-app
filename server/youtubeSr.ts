/**
 * youtube-sr 4.3.12 (la última) se cae con la búsqueda entera si un resultado trae el autor sin enlace
 * a su canal (`browseId` de undefined). Acá se envuelve el lector de cada video: se completa el enlace
 * que falta y, si aun así falla, se descarta solo ese resultado.
 */
import { Util, YouTube } from 'youtube-sr';

type Parse = (data: any) => unknown;
const util = Util as unknown as { parseVideo: Parse };
const original: Parse = util.parseVideo.bind(util);

const NO_LINK = { browseEndpoint: {}, commandMetadata: { webCommandMetadata: { url: '' } } };

util.parseVideo = (data) => {
  try {
    return original(data);
  } catch {
    try {
      const video = data.videoRenderer;
      const [author, ...rest] = video.ownerText.runs;
      return original({ videoRenderer: { ...video, ownerText: { runs: [{ ...author, navigationEndpoint: NO_LINK }, ...rest] } } });
    } catch {
      return undefined;
    }
  }
};

export { YouTube };
