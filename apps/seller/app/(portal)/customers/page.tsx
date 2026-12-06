import { Suspense } from "react";
import { CustomerLookup } from "@/components/customers/customer-lookup";

export default function CustomersPage() {
  // useSearchParams needs a Suspense boundary to keep the route static.
  return (
    <Suspense>
      <CustomerLookup />
    </Suspense>
  );
}
