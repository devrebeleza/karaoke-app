# Karaoke

App web de karaoke con YouTube: una pantalla **TV** (reproductor + cola) y un **remoto** en el celular, sincronizados en tiempo real con socket.io. Las salas viven en memoria del servidor (sin base de datos ni cuentas).

Stack: React + Vite + TypeScript + Tailwind (frontend), Node + Express + socket.io (servidor, mismo repo).

## Cómo correrla

```bash
npm install
npm run dev        # servidor (3001) + Vite (5174), ambos en 0.0.0.0
npm test           # tests de la lógica de la sala (vitest)
```

Abrí `http://localhost:5174` en la PC y tocá **Crear sala**.

Versión compilada (un solo puerto): `npm run build && npm start` → `http://localhost:3001`.
Otro puerto: `PORT=4000 npm start` (en dev, `PORT` cambia el del servidor; Vite sigue en 5174).

## Entrar desde el celular

1. La PC y el celular deben estar en la **misma Wi-Fi**.
2. Con la TV abierta en la PC, escaneá el **QR** de abajo a la derecha (apunta a `http://<IP de la PC>:<puerto>/remote/<código>`; la IP la detecta el servidor).
3. O entrá a mano a `http://<IP de la PC>:5174`, tocá **Unirse** y escribí el código de 4 dígitos y tu nombre.

Si el celular no conecta, suele ser el firewall de Windows: permití Node.js en redes privadas (puertos 5174 y 3001). Si la PC tiene varios adaptadores (VPN, WSL, VirtualBox) y el QR muestra una IP equivocada, entrá a mano con la IP de tu Wi-Fi.

## Uso

- **TV** (`/tv/<código>`): reproduce en orden con autoplay, pasa al siguiente al terminar y, si un video no permite insertarse (error 101/150 u otro), muestra un aviso y salta. Si el navegador bloquea el autoplay aparece un botón «Tocá para iniciar».
- **Remoto** (`/remote/<código>`): pestañas **Agregar** (link o id de YouTube), **En cola** (en vivo, con quién pidió y quién canta; «Saltar» solo para quien pidió el tema que suena; «Quitar» saca de la cola los temas propios, y desde la TV cualquiera (también se puede cambiar quién canta un tema pendiente, y desde cualquier celular quedarse con uno ajeno con «Cantarla yo»)) y **Cantantes**.
- **Cantantes y sorteo**: anotá cantantes (aunque no tengan celular) y tocá **🎲 Sortear**. Se sortea el orden de los cantantes y la cola se reordena por turnos: un tema de cada uno, en el orden sorteado, y vuelta a empezar. El tema que suena no se toca. La cola alterna sola: si alguien pide varios seguidos, quien se suma después no espera a que los cante todos. Al agregar un tema podés elegir quién canta; con cantantes anotados se sugiere (en la TV y en el celular) a quien hace más que no tiene turno; en el celular, «Asignarme las canciones a mí» las deja a tu nombre.

## Videos que no se pueden reproducir

Se busca detectarlos antes de que les toque sonar, en tres momentos:

1. **Al agregar** (rechazo inmediato en el celular, no entra a la cola). Dos revisiones en paralelo:
   - el servidor consulta oEmbed: video inexistente, privado, eliminado o con inserción desactivada;
   - la TV lo carga sin reproducirlo en un reproductor oculto: ve bloqueos que oEmbed deja pasar (error 101/150).
2. **En la cola:** la TV repasa los temas pendientes (por si se agregaron sin TV conectada o no contestó a tiempo) y quita los que fallan, con aviso en la TV y en los celulares.
3. **Al reproducir:** último recurso, aviso + salto automático.

La pestaña **Populares** elige, entre los videos de karaoke encontrados, el primero que se pueda insertar.

Si algo no se puede verificar (sin TV, red lenta) el tema se acepta. Lo que solo falla al reproducir de verdad sigue llegando al paso 3.

## Publicarla en Render (gratis)

Vercel/Netlify no sirven: necesitan un servidor siempre encendido por los sockets y las salas en memoria. En [Render](https://render.com): *New → Blueprint*, elegí este repo y se usa `render.yaml` (Web Service gratuito, `npm run build` + `npm start`). La URL queda `https://<nombre-del-servicio>.onrender.com`; el QR de la TV usa esa URL sola. Limitaciones del plan gratis: se duerme tras ~15 min sin tráfico (la primera visita tarda ~1 min) y al dormirse se pierden las salas.

## Estructura

- `server/room.ts` — lógica pura de la sala (agregar, avanzar, saltar, error, cantantes, sorteo) + `room.test.ts`
- `server/store.ts` — salas en memoria y difusión de estado; `server/index.ts` — Express + socket.io
- `shared/` — tipos y parser de links de YouTube (con tests)
- `src/` — frontend (Inicio, TV, Remoto)

Fuera de alcance por ahora: búsqueda con la API de YouTube, reacciones, PWA, base de datos, cuentas.

## Catálogo de links para karaoke

`data/catalog.json` tiene ~130 temas populares en Argentina (rock nacional, cumbia, pop, folklore, baladas e internacionales) con el link de YouTube de una versión karaoke de cada uno (`artist`, `title`, `genre`, `videoId`, `url`, `channel`, `views`). Se regenera con `npm run catalog` (tarda ~10 min; la lista de temas está en `scripts/songs.ts`). Es scraping sin API key, y los links pueden caer con el tiempo: conviene regenerarlo de vez en cuando.
