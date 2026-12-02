import { Suspense } from 'react';
import NewRecipeClient from './NewRecipeClient';

export default function NewRecipePage() {
  return (
    <Suspense fallback={<div>Loading recipe form...</div>}>
      <NewRecipeClient />
    </Suspense>
  );
}
