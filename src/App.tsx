import HojaInspeccion from './HojaInspeccion.jsx';

export function App() {
  const handleGuardar = (marcas: unknown[]) => {
    // Punto de integracion con almacenamiento local o API del taller
    if (import.meta.env.DEV) {
      console.info('Inspeccion Mecano guardada:', marcas);
    }
  };

  return <HojaInspeccion onGuardar={handleGuardar} />;
}

export default App;
