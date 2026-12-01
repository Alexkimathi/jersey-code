'use client';

// customer_addresses table is not part of the current schema.
// This component is not used anywhere in the application.
export default function CustomerAddressBook(_props: {
  customerId: string;
  onSelectAddress?: (address: unknown) => void;
}) {
  return null;
}
