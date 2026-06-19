<div align="center">

<img src="docs/screenshots/01-title.png" width="640" alt="Machinamon">

# 🤖 Machinamon

**Incuba, afina y cría a tu propio monstruo mecánico en un taller idle de estética GBA.**

[![▶ jugar ahora](https://img.shields.io/badge/▶_jugar_ahora-machinamon-brightgreen?style=for-the-badge)](https://gavilanbe.github.io/gomi/)

![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white)
![Phaser](https://img.shields.io/badge/Phaser-3-8A2BE2?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

</div>

---

## Qué es esto

**Machinamon** es un prototipo de juego *idle / incremental* sobre monstruos mecánicos, con un pixel art al estilo de la Game Boy Advance. Eliges uno de cinco huevos de engranajes, lo afinas a golpe de clic, lo incubas y ves cómo tu criatura **Rivetot** crece por etapas. Mientras tanto generas calor y tornillos que reinviertes en mejoras del taller. Todo corre en el navegador con Phaser 3 y guarda tu progreso solo.

## 📖 La historia

En un taller olvidado, lleno de relojería y vapor, descansan cinco huevos de latón a la espera de chispa. Tu trabajo es sencillo y obsesivo: ajustar cada engranaje hasta que el huevo vibre en su punto justo, mantener la lámpara caliente y dejar que la incubadora haga su magia.

De ahí nace **Rivetot**, una pequeña criatura de cobre y tornillos que pasa de `egg` a `child`, luego a `teen` y por fin a `adult`. Cada vuelta de manivela genera calor; cada calibración suelta tornillos. Con esos tornillos compras mejoras y dejas que el taller siga trabajando aunque tú no estés mirando.

## 🎮 Cómo se juega

Todo se controla con el **ratón** sobre la interfaz. No hace falta teclado.

| Acción | Cómo |
| --- | --- |
| 🥚 **Elegir huevo** | Haz clic en uno de los cinco huevos del menú inicial (cada uno con sus rasgos). |
| 🔧 **Afinar el huevo** | Pulsa **Tune Egg** para calibrarlo: genera calor y suelta tornillos. |
| 🔥 **Incubar** | Mantén el calor para hacer subir la barra de **Hatch** hasta que Rivetot eclosione y crezca. |
| 🛠️ **Comprar mejoras** | Gasta tornillos en las tarjetas del taller (Auto Winder, Warm Lamp, Gear Snacks). |
| ♻️ **Reset** | El botón **Reset** reinicia la partida desde cero. |

### Los cinco huevos

| Huevo | Rasgo |
| --- | --- |
| ⚙️ **Brass Gear** | constante (*steady*) |
| 🔵 **Circuit Blue** | rápido (*quick*) |
| 🟢 **Moss Copper** | paciente (*patient*) |
| 🔴 **Boiler Red** | activo (*active*) |
| ⚪ **Clockwork Pearl** | equilibrado (*balanced*) |

### Mejoras del taller

| Mejora | Efecto |
| --- | --- |
| **Auto Winder** | tornillos en idle (sin tocar nada). |
| **Warm Lamp** | incuba más rápido. |
| **Gear Snacks** | Rivetot crece más rápido. |

## 📸 Capturas

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/02-play.png" width="420" alt="Incubando el huevo"><br><sub>Incubando a Rivetot</sub></td>
    <td align="center"><img src="docs/screenshots/03-action.png" width="420" alt="El taller en marcha"><br><sub>El taller en marcha</sub></td>
  </tr>
</table>

## ▶️ Jugar

Juega directamente en el navegador: **https://gavilanbe.github.io/gomi/**

O ejecútalo en local:

```bash
npm install
npm run dev
# Abre la URL que imprime Vite (p. ej. http://127.0.0.1:5173/)
```

Para reconstruir los spritesheets tras editar las hojas procesadas:

```bash
python3 tools/build_spritesheets.py
```

## 🛠️ Bajo el capó

- **[Phaser 3](https://phaser.io/)** como motor de juego.
- **TypeScript** para toda la lógica del bucle idle.
- **Vite** para el bundling y el dev server.
- **localStorage** para guardar el progreso automáticamente.
- Pipeline propio de **spritesheets en Python** (`tools/build_spritesheets.py`) que procesa el pixel art estilo GBA en `public/assets/`.

## 📦 Créditos

Hecho por [**@gavilanbe**](https://github.com/gavilanbe). Uno más de mi colección de juegos web hobby. 🎮

## 📄 Licencia

[MIT](LICENSE)
