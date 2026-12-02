import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useOrder } from '@/queries/orders';
import { isApiError } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { NftImage } from '@/components/nft/NftImage';
import { formatDatePt } from '@/lib/utils';
import { usePageTitle } from '@/hooks/usePageTitle';

const WALLET = { metamask: 'MetaMask', walletconnect: 'WalletConnect', coinbase: 'Coinbase Wallet' } as const;
const short = (h: string) => `${h.slice(0, 6)}…${h.slice(-4)}`;

function ThankYouIcon() {
  return (
    <svg aria-hidden width="48" height="56" viewBox="0 0 48 56" fill="none" stroke="#d28a4c" strokeWidth="2.5" strokeLinejoin="round" className="mx-auto">
      <rect x="9" y="3" width="30" height="26" rx="3" /><path d="M16 12h16M16 19h16" strokeLinecap="round" />
      <path d="M3 22v26a3 3 0 0 0 3 3h36a3 3 0 0 0 3-3V22M3 24l21 15 21-15" />
    </svg>
  );
}

/** Recibo = snapshot do pedido (valores gravados na criação). Só exibe confirmação se o pedido está confirmado. */
export function ReceiptPage() {
  usePageTitle('Pedido — Kurio');
  const { orderId } = useParams({ from: '/orders/$orderId' });
  const navigate = useNavigate();
  const q = useOrder(orderId);
  const o = q.data;
  const close = () => void navigate({ to: '/', search: {} });
  const notFound = q.isError && isApiError(q.error) && q.error.code === 'NOT_FOUND';

  return (
    <div className="min-h-[70vh]">
      <Dialog open onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-w-[578px] p-0" closeLabel="Fechar recibo">
          {q.isPending ? (
            <div className="space-y-3 p-8" aria-busy="true"><Skeleton className="mx-auto h-14 w-12" /><Skeleton className="h-6" /><Skeleton className="h-[200px]" /><DialogTitle className="sr-only">Carregando pedido</DialogTitle></div>
          ) : notFound || !o ? (
            <div className="space-y-4 p-8 text-center"><DialogTitle className="text-[18px] font-bold">Pedido não encontrado</DialogTitle><DialogDescription>Não localizamos este pedido na sua conta.</DialogDescription><Button asChild><Link to="/" search={{}}>Voltar ao início</Link></Button></div>
          ) : o.status === 'pending' ? (
            <div role="status" className="space-y-3 p-8 text-center"><DialogTitle className="text-[18px] font-bold">Pedido pendente</DialogTitle><DialogDescription>Aguardando a confirmação na rede. Esta tela será atualizada automaticamente.</DialogDescription></div>
          ) : o.status === 'declined' ? (
            <div role="alert" className="space-y-4 p-8 text-center"><DialogTitle className="text-[18px] font-bold text-danger">Pagamento recusado</DialogTitle><DialogDescription>{o.failureReason} Seus itens continuam no carrinho.</DialogDescription><Button asChild><Link to="/cart">Voltar ao carrinho</Link></Button></div>
          ) : (
            <div>
              <div className="px-8 pb-4 pt-8 text-center">
                <ThankYouIcon />
                <DialogTitle className="mt-4 text-[15px] font-bold text-sand">Seus NFTs agora estão na sua carteira</DialogTitle>
                <DialogDescription className="sr-only">Recibo do pedido confirmado</DialogDescription>
              </div>
              <dl className="grid grid-cols-2 gap-3 border-y border-accent/70 px-8 py-3 text-[12px] sm:grid-cols-4 sm:divide-x sm:divide-accent/70">
                <div><dt className="font-bold text-sand">ID da transação</dt><dd className="text-sand" title={o.txHash ?? ''}>{o.txHash ? short(o.txHash) : '—'}</dd></div>
                <div className="sm:pl-4"><dt className="text-sand">Data</dt><dd className="text-sand">{formatDatePt(o.createdAt)}</dd></div>
                <div className="sm:pl-4"><dt className="text-sand">Total</dt><dd className="text-sand">{o.total} ETH</dd></div>
                <div className="sm:pl-4"><dt className="font-bold text-sand">Carteira</dt><dd className="text-sand">{WALLET[o.walletProvider]}</dd></div>
              </dl>
              <div className="px-8 py-4">
                <h2 className="text-[13px] font-bold">Detalhes da transação</h2>
                <table className="mt-2 w-full text-[13px]">
                  <thead className="border-b border-line text-left"><tr><th className="py-1 font-bold">NFTs</th><th className="px-3 text-center font-bold">Edições</th><th className="pl-3 text-right font-bold">Subtotal</th></tr></thead>
                  <tbody>
                    {o.items.map((i) => (
                      <tr key={`${i.nftId}-${i.edition}`}>
                        <td className="py-2"><div className="flex items-center gap-3"><div className="h-[50px] w-[50px] shrink-0 overflow-hidden rounded-[6px]"><NftImage image={i.image} alt="" sizes="50px" width={160} /></div><div><p className="font-bold">{i.name}</p><p className="text-[12px] text-sand">ID do token: {i.tokenId}</p></div></div></td>
                        <td className="text-center text-sand">(x {i.quantity})</td>
                        <td className="text-right font-bold text-accent-text">{i.lineTotal} ETH</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <dl className="mt-2 space-y-1 border-b border-line pb-3 text-[13px]">
                  <div className="flex justify-end gap-10"><dt>Taxa de rede</dt><dd>{o.networkFee} ETH</dd></div>
                  <div className="flex justify-end gap-10 font-bold"><dt>Total</dt><dd className="text-accent-text">{o.total} ETH</dd></div>
                </dl>
                <p className="mx-auto mt-3 max-w-[340px] text-center text-[12px] text-sand">Transação confirmada na {o.network === 'ethereum' ? 'Ethereum' : o.network === 'polygon' ? 'Polygon' : 'Solana'}. A propriedade foi transferida para sua carteira conectada e registrada na rede.</p>
                <div className="mt-4 text-center"><Button asChild size="sm"><a href={`https://etherscan.io/tx/${o.txHash}`} target="_blank" rel="noopener noreferrer">Ver no Etherscan<span className="sr-only"> (link simulado, abre em nova aba)</span></a></Button></div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
