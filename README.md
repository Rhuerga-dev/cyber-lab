# Cyber Lab

Curso interactivo de ciberseguridad desde cero, con hoja de ruta, certificaciones y registro de resultados.
Publicado en https://cyber.huergalabs.dev

## Cómo está montado
- **Este repo (público)** es solo la carcasa: la página, el estilo, el inicio de sesión, la sincronización y Mi lab.
- **El contenido (privado)** —lecciones, simulador de terminal, ejercicios de Redes y Repaso— vive en el repo
  `cyber-lab-content`. Aquí aparece como la carpeta `private/` (un enlace, ignorado por git).
- **La API (`cyber-lab-api`, Laravel)** guarda las cuentas, sirve el contenido (`GET /api/content`) **solo después
  de iniciar sesión** y enciende los laboratorios de Mi lab a través del Runner de Docker.
- En local (`localhost`) la web carga el contenido directamente de `private/js/`, sin cuenta, para probar.

## Secciones
- **Hoja de ruta**: 5 fases con temas y certificaciones recomendadas.
- **Curso**: lecciones guiadas por agentes (Nova, Marco y Lía) con tareas en una terminal simulada, y exámenes.
- **Repaso**: tarjetas de repaso espaciado con lo que ya has visto.
- **Terminal**: laboratorio libre con la red ficticia de LabCorp (10.10.10.0/24).
- **Práctica**: niveles de binario y máscaras, más la calculadora de bits.
- **Redes**: ejercicios de switches y routers Cisco en un simulador.
- **Mi lab**: Juice Shop y DVWA aislados en Docker (con un clic, o a mano con `lab/docker-compose.yml`) y retos.
- **Certificaciones**: estado, fecha y nota de cada certificación.
- **Resultados**: historial, horas y copia de seguridad.

## Archivos
- `index.html`, `login.html`: la app y la página de entrada.
- `js/app.js`: hoja de ruta, práctica, certificaciones, resultados y Mi lab.
- `js/sync.js`: cuenta, sesión y sincronización del progreso con la API.
- `js/labs.js`, `js/retos.js`: laboratorios aislados y retos de Mi lab.
- `js/i18n.js`, `js/lang/en-ui.js`: idioma (español / inglés) de la interfaz.
- `lab/docker-compose.yml`: el laboratorio para encender a mano (solo en `127.0.0.1`).
- `tools/`: comprobadores (`check-lessons.js`, `test-exams.js`) y `bump-cache.js`.

## Progreso
Se guarda siempre en el navegador (localStorage). Con sesión iniciada, además se sincroniza con la nube (la API),
así que sigue contigo en otros dispositivos. Desde Resultados se puede descargar e importar una copia.

## Despliegue
Sitio estático en GitHub Pages con el dominio `cyber.huergalabs.dev` (archivo `CNAME`). La carpeta `private/` no se
publica: ese contenido solo llega desde la API.

### Caché del navegador (`?v=`)
El `?v=` de los `<script>`/`<link>` se pone solo según el contenido del JS, para que el navegador recargue
solo cuando algo cambia. Lo hace `tools/bump-cache.js`, que corre en cada commit **si activas el hook una vez**:

```sh
git config core.hooksPath tools/hooks
```

También puedes correrlo a mano antes de subir: `node tools/bump-cache.js`.
