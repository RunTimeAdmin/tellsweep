export async function submitApplication(form: Record<string, string>) {
  // In a real application, this would be an API call to submit the application
  localStorage.setItem('application', JSON.stringify(form));
  return { ok: true };
}
