// jsdom no implementa scrollTo; React Router lo usa para restaurar el desplazamiento.
window.scrollTo = () => {};
