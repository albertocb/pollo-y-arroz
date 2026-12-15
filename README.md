# Pollo y Arroz

App de seguimiento nutricional basada en evidencia para gente que entrena
con cargas, cocina por lotes y alterna volumen, mantenimiento y definición.
Android ahora; iOS más adelante.

- Visión y hoja de ruta: [docs/PRODUCTO.md](docs/PRODUCTO.md)
- Cifras y fuentes: [docs/EVIDENCIA.md](docs/EVIDENCIA.md)
- Normas para trabajar en el repo: [AGENTS.md](AGENTS.md)
- Publicar una versión: [docs/RELEASING.md](docs/RELEASING.md)

## Arrancar

Node 24 LTS o más reciente, JDK 17 y el SDK de Android.

```bash
npm install
```
```bash
JAVA_HOME=/usr/lib/jvm/java-17-openjdk npx expo run:android --port 8082
```

## Comprobaciones

```bash
npm run typecheck && npm run lint && npm test && npm run test:ui
```

## Licencia

MIT. Consulta [LICENSE](LICENSE).
