import './index.css';

// App e MSW são baixados em paralelo; a renderização só começa quando o MSW já está ativo.
async function bootstrap() {
  const mocks = import.meta.env.VITE_ENABLE_MOCKS === 'true' ? import('./mocks/browser') : null;
  const app = import('./bootstrap');
  if (mocks) await (await mocks).enableMocking();
  (await app).mount();
}
void bootstrap();
