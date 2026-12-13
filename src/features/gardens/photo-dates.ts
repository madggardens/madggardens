export function todayInputDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function suggestedPhotoDate(file: File) {
  const date = new Date(file.lastModified);
  if (Number.isNaN(date.getTime())) return todayInputDate();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const value = `${date.getFullYear()}-${month}-${day}`;
  return value > todayInputDate() ? todayInputDate() : value;
}

export function formatPhotoDate(value: string) {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value}T12:00:00`));
}
