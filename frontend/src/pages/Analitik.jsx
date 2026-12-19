import { Page } from '../components';

export default function Analitik() {
  const url = import.meta.env.VITE_DS_DASHBOARD_URL || 'https://roemahcraftdashboard.streamlit.app/?embed=true';

  return (
    <Page title="Analitik" subtitle="Dashboard dari tim Data Science.">
      <div className="w-full overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
        <iframe
          src={url}
          title="Dashboard Analitik Roemah Craft"
          className="w-full h-[80vh] min-h-[680px] border-0"
          loading="lazy"
        />
      </div>
    </Page>
  );
}
