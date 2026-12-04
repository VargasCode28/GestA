# GestA

GestA es un espacio personal de gestión para personas y pequeños negocios que necesitan organizar el trabajo diario sin repartir la información entre varias aplicaciones.

## ¿Qué problema resuelve?

Reúne tareas, operaciones e aprendizaje de inglés en un solo sistema privado. Permite convertir pendientes dispersos en acciones concretas, controlar pedidos y entregas, vigilar inventario y practicar inglés orientado al trabajo en tecnología.

## ¿Qué hace el sistema?

### Gestión de tareas

- Permite crear, editar, completar y eliminar tareas personales.
- Clasifica tareas por prioridad y fecha límite.
- Incluye filtros, ordenación y vista de calendario.
- Permite importar archivos `.xlsx` o `.csv`, revisar los datos antes de guardarlos y descargar una planilla en Excel.
- Puede utilizar Gemini para corregir títulos incompletos, sugerir prioridades y ordenar las tareas importadas.
- Mantiene las tareas separadas por usuario.

### Administración de operaciones

- Registra pedidos, entregas e inventario.
- Calcula automáticamente el neto, el IVA del 19 % y el total de cada pedido chileno.
- Permite cambiar el estado de pedidos y entregas.
- Asocia una entrega con un pedido cuando corresponde.
- Muestra productos con existencias iguales o inferiores al mínimo configurado.
- Presenta un resumen de pedidos activos, entregas pendientes y productos por reponer.

### Aprendizaje de inglés

- Ofrece lecciones de gramática y vocabulario para contextos profesionales de tecnología.
- Permite marcar lecciones como aprendidas y consultar el progreso.
- Guarda palabras y notas en un cuaderno personal de vocabulario.
- Incluye conversaciones por texto o voz con un coach de IA llamado Alex para practicar situaciones de trabajo; el dictado y la lectura en voz alta dependen del navegador.
- Corrige respuestas en inglés y ofrece una explicación breve en español.

### Cuenta personal

- Permite registrarse e iniciar sesión.
- Protege las tareas y los datos de operaciones por usuario.
- Permite cerrar la sesión desde el encabezado de la aplicación.

## Tecnologías

- Nuxt 4 y Vue 3
- TypeScript
- Pinia
- PostgreSQL
- Google Gemini
- Papaparse y bibliotecas de lectura/exportación de Excel

## Requisitos

- Node.js y npm
- PostgreSQL
- Opcional: una clave de Google Gemini para las funciones de inteligencia artificial

## Configuración

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar PostgreSQL

Crea una base de datos vacía y configura `DATABASE_URL` en el archivo `.env` local y en el entorno del servidor. No incluyas la URL privada de conexión en el repositorio. La aplicación no contiene una URL de base de datos predeterminada.

Al iniciar Nuxt, el servidor crea automáticamente las tablas necesarias para usuarios, sesiones, tareas, pedidos, entregas e inventario.

### 3. Configurar Gemini

Crea una clave en [Google AI Studio](https://aistudio.google.com/apikey) y agrégala al archivo `.env`:

```text
GEMINI_API_KEY=TU_CLAVE
```

También se acepta `NUXT_GEMINI_API_KEY`. La clave se utiliza únicamente en el servidor.

Las funciones sin IA siguen disponibles aunque no exista una clave; en ese caso, las funciones que dependen de Gemini no podrán generar respuestas.

No incluyas contraseñas, datos personales ni información sensible de clientes al usar el asistente.

## Ejecutar el proyecto

### Desarrollo

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`.

### Producción

```bash
npm run build
npm run preview
```

También puedes generar una salida estática con:

```bash
npm run generate
```
<img width="1871" height="770" alt="Screenshot 2026-12-04 181508" src="https://github.com/user-attachments/assets/fa3cce35-6bbf-4c18-9f3b-d3156294191f" />
<img width="1890" height="867" alt="Screenshot 2026-12-04 182049" src="https://github.com/user-attachments/assets/b804d6ba-8b0f-4642-b4ae-f8f91051cdde" />
<img width="1916" height="857" alt="Screenshot 2026-12-04 182031" src="https://github.com/user-attachments/assets/88c47da1-8f49-4d30-90c2-1a0885037995" />


<img width="1920" height="1210" alt="FireShot Capture 211 -  -  localhost" src="https://github.com/user-attachments/assets/49f5368c-c869-41c1-9c53-3a8be018fcbc" />

<img width="1920" height="1586" alt="FireShot Capture 210 -  -  localhost" src="https://github.com/user-attachments/assets/690f34b5-5c3c-4e77-b17a-99450d2251ca" />

<img width="1920" height="2201" alt="FireShot Capture 212 -  -  localhost" src="https://github.com/user-attachments/assets/a14d7b21-820e-4542-b8e9-4e210885a216" />


