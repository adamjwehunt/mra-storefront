import { PageLoading } from "@/components/loading-dots";

export default function CartLoading() {
  return <section className="shell page-section cart-page" aria-busy="true" aria-label="Loading cart">
    <h1>Shopping cart</h1>
    <PageLoading label="Loading cart" />
  </section>;
}
