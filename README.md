# 🤖 Machinamon

Un prototipo de juego idle/incremental con monstruos mecánicos al estilo GBA. Incuba, cría y mejora a tu criatura mientras generas calor y tornillos.

## ✨ Características

- Bucle idle/incremental: elige uno de cinco huevos mecánicos y afínalo para generar calor y tornillos.
- Incuba a Rivetot y hazlo crecer por sus etapas `child`, `teen` y `adult`.
- Compra mejoras del taller con los tornillos que vas acumulando.
- Progreso guardado automáticamente en `localStorage`.
- Sprites de monstruos estilo GBA, con pipeline propio de spritesheets.

## 🚀 Cómo jugar / ejecutar

```bash
npm install
npm run dev -- --port 5173
# Abre http://127.0.0.1:5173/

# Producción:
npm run build

# Reconstruir spritesheets tras editar las hojas procesadas:
python3 tools/build_spritesheets.py
```

## 🎮 Controles

- Interacción con ratón sobre la interfaz (afinar el huevo, incubar, comprar mejoras).

## 🛠️ Tecnología

- Phaser 3 + TypeScript + Vite.
- Assets en `public/assets/` (raw, generated y sprites) y herramienta de empaquetado en Python.

## 📦 Parte de mi colección de juegos

Uno más de mis juegos web hobby. ¡A explorar! 🎮
