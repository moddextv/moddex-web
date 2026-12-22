import { auth } from '@/auth';
import { Container } from '@/components/UI/Container';
import { SupportPrototype } from '@/components/Support/SupportPrototype';
import { serverConfig } from '@/serverConfig';
import { getTopDonation } from '@/utils/api/moddex/public';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Support (prototype)', robots: { index: false, follow: false } };

// the signed-in person's chat colour, straight from helix with an app token
const chatColor = async (userId: string): Promise<string | null> => {
  try {
    const token = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: serverConfig.twitch.clientId,
        client_secret: serverConfig.twitch.clientSecret,
        grant_type: 'client_credentials'
      })
    }).then((response) => response.json() as Promise<{ access_token?: string }>);
    if (!token.access_token) return null;
    const answer = await fetch(
      `https://api.twitch.tv/helix/chat/color?user_id=${encodeURIComponent(userId)}`,
      {
        headers: {
          'Client-Id': serverConfig.twitch.clientId,
          Authorization: `Bearer ${token.access_token}`
        }
      }
    ).then((response) => response.json() as Promise<{ data?: { color?: string }[] }>);
    return answer.data?.[0]?.color || null;
  } catch {
    return null;
  }
};

export default async function SupportPage() {
  const [top, session] = await Promise.all([
    getTopDonation().catch(() => ({ totalCents: null })),
    auth()
  ]);
  const color = session?.user?.id ? await chatColor(session.user.id) : null;

  return (
    <main id="main" className="flex-grow">
      <Container>
        <SupportPrototype
          topCents={top.totalCents ?? 12000}
          login={session?.user?.login ?? null}
          color={color}
        />
      </Container>
    </main>
  );
}
