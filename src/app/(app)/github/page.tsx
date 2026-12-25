import GithubLiveBoard from "@/components/github-live-board";
import { canOpenPage } from "@/lib/api-guard";
import { fetchGithubLiveRepos } from "@/lib/github";
import { getUserTz } from "@/lib/user-tz";

export const metadata = { title: "GitHub Live" };

export default async function GithubPage() {
  if (!(await canOpenPage("/github"))) return null;
  const [data, timeZone] = await Promise.all([fetchGithubLiveRepos(), getUserTz()]);

  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 p-4 md:px-8 md:py-8 xl:px-10">
      <header className="spring-card spring-d1 flex flex-col gap-1">
        <span className="kicker">GitHub Live</span>
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Repositórios e CI</h1>
        <p className="m-0 text-sm text-mute">Repositórios, últimos commits e status do GitHub Actions em tempo real</p>
      </header>

      <GithubLiveBoard
        initialConfigured={data.configured}
        initialRepos={data.repos}
        initialFetchedAt={data.fetchedAt}
        initialError={data.error}
        timeZone={timeZone}
      />
    </main>
  );
}
