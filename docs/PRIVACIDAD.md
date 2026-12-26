# Control de datos privados

Evita que lleguen a GitHub claves o datos que identifiquen a una persona. La
norma está en `AGENTS.md`; esto explica la comprobación automática.

## Cuándo actúa

| Momento | Qué mira |
| --- | --- |
| Al confirmar (`pre-commit`) | Lo que se va a guardar y la firma del commit |
| Al subir (`pre-push`) | Cada commit y etiqueta que aún no está en GitHub, con su mensaje y su firma |
| En GitHub (Actions) | Lo mismo en cada PR y en `main`, más el texto del PR y de la versión, y [gitleaks](https://github.com/gitleaks/gitleaks) |

Los dos primeros paran el dato **antes** de que salga. El de GitHub avisa cuando
ya se ha subido: es la red para quien no tenga los otros dos.

## Qué busca

- Claves, tokens y contraseñas; archivos `.env`, de claves o de base de datos.
- Correos que no sean de los que ocultan la dirección, también en la firma.
- Teléfonos de España y el Reino Unido, cuentas bancarias, DNI y NIE.
- Rutas con el nombre de usuario de un ordenador.
- Fotos con metadatos, que pueden llevar el lugar, la fecha y el móvil.
- Tu lista de palabras privadas.

Solo mira lo que se añade. Dice dónde está el problema, nunca el valor.

**Lo que no puede ver:** lo que cuenta una frase, lo que se ve en una imagen y lo
que hay dentro de un APK. Eso se revisa a mano.

## Palabras privadas

Apellidos, calle, correo personal: lo que solo tú sabes que es privado. Una por
línea y **nunca dentro de un repositorio**:

- En el ordenador, en `~/.config/privacidad/palabras.txt`. Sirve para todos los
  proyectos.
- En GitHub, en un secreto llamado `PRIVACIDAD_PALABRAS` (Settings → Secrets and
  variables → Actions). Es opcional y va en cada repositorio.

## Si avisa por error

Añade el texto exacto, o la ruta del archivo, a `.privacidad-permitidos`. Ese
archivo es público.

## Copiarlo a otro repositorio

Hace falta Python 3 y nada más. Desde este:

```bash
python3 scripts/privacidad.py copiar ../otro-repositorio
```

Copia cuatro archivos y activa los hooks en esa carpeta. Después, en el otro:

1. `python3 scripts/privacidad.py todo` revisa lo que ya tiene.
2. Copia a su `AGENTS.md` la sección «Privacidad de lo que se publica».
3. Los hooks no viajan con `git clone`. Si usa npm, añade a sus `scripts`
   `"prepare": "python3 scripts/privacidad.py instalar || true"` y se activan con
   `npm install`. Si no, ejecuta `python3 scripts/privacidad.py instalar` en cada
   clon.

`privacidad.py` debe ser idéntico en todos: un fallo se corrige en todos a la vez.
