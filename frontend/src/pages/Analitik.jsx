import { Empty, Page } from '../components';

export default function Analitik() {
  const url = import.meta.env.VITE_DS_DASHBOARD_URL;

  return (
    <Page title="Analitik" subtitle="Dashboard dari tim Data Science.">
      {url ? (
        <iframe
          title="Dashboard DS"
          src={url}
          className="h-[calc(100vh-14.5rem)] w-full rounded-lg border border-line bg-white"
        />
      ) : (
        <Empty
          title="Analitik sedang tidak tersedia"
          hint="Dashboard DS belum dikonfigurasi."
        />
      )}
    </Page>
  );
}