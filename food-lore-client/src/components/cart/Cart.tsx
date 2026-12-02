"use client";
import './cart.css';
import Link from 'next/link';
import { useState, useEffect } from "react";
import { CartItem } from "@/types/cart";


export default function Cart() {
    //use state is storing changes and effect isrunning the code automatically when the component loads

    //holds the list of groceries
    const [items, setItems] = useState<CartItem[]>([]);
    //checks if the page is loading
    const [loading, setLoading] = useState(true);

    //  Add Item State (stores what the user types)
    const [newName, setNewName] = useState("");
    const [newQty, setNewQty] = useState("");

    // Edit Item State (keeps track of whats being edited and holds what the user types )
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editName, setEditName] = useState("");
    const [editQty, setEditQty] = useState("");

    const [user, setUser] = useState<any>(null);
    const [activeRecipe, setActiveRecipe] = useState<{
        id: string;
        title: string;
        image: string;
        category: string;
        area: string;
        ingredientCount: number;
    } | null>(null);

    useEffect(() => {
        const saved = localStorage.getItem("cartRecipe");
        if (saved) {
            try {
                setActiveRecipe(JSON.parse(saved));
            } catch {
                setActiveRecipe(null);
            }
        }
    }, []);

    //runs when the page loads
    useEffect(() => {
        async function fetchCart() {
            try {
            const res = await fetch("/api/cart");

            if (res.status === 401) {
                setItems([]);
                return;
            }

            const data = await res.json();

            if (!res.ok) {
                console.error("Could not load cart:", data);
                return;
            }

            setItems(data.items ?? []);
            } catch (err) {
            console.error("Error loading cart:", err);
            } finally {
            setLoading(false);
            }
        }

        fetchCart();
    }, []);

    // Add a new item 
    async function handleAddItem(e: React.FormEvent) {
        //keeps it from reloading the whole page
        e.preventDefault();
        //keeps it from adding empty items
        if (!newName.trim()) return;
        //sends the new name and quantity
        const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), quantity: newQty.trim() }),
        });
        //adds new item to the end of the list and clears the text fields
        if (res.ok) {
        const data = await res.json();
        setItems((prev) => [...prev, data.item]);
        setNewName("");
        setNewQty("");
        }
    }

    // Toggle the purchased checkbox
    async function handleTogglePurchased(item: CartItem) {
        //makses the purchased option true/false by flipping it
        const updatedStatus = !item.is_purchased;

        const res = await fetch(`/api/cart/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_purchased: updatedStatus }),
        });

        if (res.ok) {
        const data = await res.json();
        setItems((prev) =>
            prev.map((i) => (i.id === item.id ? data.item : i))
        );
        }
    }

    // Save inline edits
    async function handleSaveEdit(itemId: number) {
        const res = await fetch(`/api/cart/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim(), quantity: editQty.trim() }),
        });

        if (res.ok) {
        const data = await res.json();
        setItems((prev) =>
            prev.map((i) => (i.id === itemId ? data.item : i))
        );
        setEditingId(null);
        }
    }

    // Delete an item
    async function handleDelete(itemId: number) {
        //removes it from neon
        const res = await fetch(`/api/cart/${itemId}`, {
        method: "DELETE",
        });
        //removes the item from the list
        if (res.ok) {
        setItems((prev) => prev.filter((i) => i.id !== itemId));
        }
    }

    function startEditing(item: CartItem) {
        setEditingId(item.id);
        setEditName(item.name);
        setEditQty(item.quantity || "");
    }
    
    const toBuyItems = items.filter((item) => !item.is_purchased);
    const purchasedItems = items.filter((item) => item.is_purchased);
    const progressPercent =
        items.length === 0 ? 0 : Math.round((purchasedItems.length / items.length) * 100);

    useEffect(() => {
        async function loadUser() {
        try {
            const response = await fetch('/api/auth/me');

            if (!response.ok) {
            setUser(null);
            return;
            }

            const data = await response.json();
            setUser(data.user);
        } catch {
            setUser(null);
        }
        }

        loadUser();
    }, []);
    
return(
    
    <div className="fl-cart-page">
        <div className="foodlore-app">
            <header className="foodlore-header">
        <div className="brand-group">
            <span className="brand-mark" aria-hidden="true">
            ♡
            </span>
            <span className="brand-name"><Link href="/">food lore.</Link></span>
        </div>

        <nav className="top-nav" aria-label="Main navigation">
          <Link href="/">Explore recipes</Link>
          <Link href="/favorites">Favorites</Link>
          <Link href="/cart">Shopping List</Link>
          <Link href="/recipes/new">Post a recipe</Link>
        </nav>

        <div className="header-actions">
          {user ? (
            <Link href="/profile" className="profile-header-link">
              <span className="mini-user">
                Hi, {user.displayName}
              </span>

              <span className="panel-avatar">
                {user.displayName
                  .split(' ')
                  .map((part: string) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            </Link>
          ) : (
            <>
              <Link href="/login" className="ghost-btn">
                Log in
              </Link>

              <Link href="/signup" className="dark-btn">
                Join the table
              </Link>
            </>
          )}
        </div>
        </header>
        </div>
        <div className="fl-cart">
            <h1>Your Shopping List</h1>
            <p className='fl-subtitle'> A little planning, an easier dinner. Edit what you need and tick it off as you shop.</p>
        
            <div className='fl-cart-layout'>
                <div className='fl-cart-main'>
                    <div className='fl-list-card'>
                        <div className='fl-list-header'>
                            <div className='fl-header-row'>
                                <h2>What you'll need</h2>
                                <span className='fl-item-count'>{items.length} · {toBuyItems.length} remaining </span>
                            </div>
                            <div className='fl-header-row'>
                                <span className='fl-progress-text'>{purchasedItems.length} of {items.length} purchased</span>
                                <span className='fl-progress-text'>{progressPercent}%</span>
                            </div>
                            <div className='fl-progress-track'>
                                <div className='fl-progress-fill' style={{ width: `${progressPercent}%`, }}></div>
                            </div>
                        </div>
                        <div className='fl-column-headers'>
                                <span className='fl-label-buy'>TO BUY · {toBuyItems.length}</span>
                                <span className='fl-label-qty'>QUANTITY</span>
                        </div>
                        <div className='fl-recipe-group'>
                            <div className='fl-recipe-group'>
                            {loading ? (
                                <div className='fl-list-footer-note'>Loading your shopping list...</div>
                            ) : (
                                <>
                                    {!loading && items.length === 0 && (
                                        <div className="fl-empty-cart">
                                            <h3>Your shopping list is empty.</h3>

                                            <p>
                                            Add an item using the form, or add ingredients from a recipe.
                                            </p>
                                        </div>
                                    )}

                                    {!loading && items.length === 0 && (
                                    <div className="fl-empty-cart">
                                        <h3>Your shopping list is empty.</h3>
                                        <p>
                                        Add an item using the form to get started.
                                        </p>
                                    </div>
                                    )}

                                    {toBuyItems.map((item) =>
                                        editingId === item.id ? (
                                            <div key={item.id} className='fl-edit-block'>
                                                <span className='fl-edit-header'>✎ Editing item</span>
                                                <div className='fl-edit-fields'>
                                                    <div className='fl-edit-field-group name'>
                                                        <span className='fl-edit-label'>Ingredient name</span>
                                                        <input
                                                            type='text'
                                                            className='fl-edit-input-large'
                                                            value={editName}
                                                            onChange={(e) => setEditName(e.target.value)}
                                                        />
                                                    </div>
                                                    <div className='fl-edit-field-group qty'>
                                                        <span className='fl-edit-label'>Quantity & unit</span>
                                                        <input
                                                            type='text'
                                                            className='fl-edit-input-large'
                                                            value={editQty}
                                                            onChange={(e) => setEditQty(e.target.value)}
                                                        />
                                                    </div>
                                                    <button
                                                        type='button'
                                                        className='fl-edit-trash'
                                                        onClick={() => handleDelete(item.id)}
                                                    >
                                                        ✖
                                                    </button>
                                                </div>
                                                <div className='fl-edit-footer'>
                                                    <span className='fl-edit-helper'>
                                                        Changes apply only to your shopping list.
                                                    </span>
                                                    <div className='fl-edit-actions'>
                                                        <button
                                                            type='button'
                                                            className='fl-btn-cancel'
                                                            onClick={() => setEditingId(null)}
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type='button'
                                                            className='fl-btn-save'
                                                            onClick={() => handleSaveEdit(item.id)}
                                                        >
                                                            Save
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div key={item.id} className='fl-cart-item'>
                                                <input
                                                    type='checkbox'
                                                    checked={item.is_purchased}
                                                    onChange={() => handleTogglePurchased(item)}
                                                />
                                                <span className='fl-cart-item-name'>
                                                    {item.name}{' '}
                                                    {item.is_optional && (
                                                        <span className='fl-item-optional'>(optional)</span>
                                                    )}
                                                </span>
                                                <span className='fl-cart-item-qty'>{item.quantity}</span>
                                                <div className='fl-item-actions'>
                                                    <button
                                                        type='button'
                                                        className='fl-action-btn'
                                                        onClick={() => startEditing(item)}
                                                    >
                                                        ✎ Edit
                                                    </button>
                                                    <button
                                                        type='button'
                                                        className='fl-action-btn'
                                                        onClick={() => handleDelete(item.id)}
                                                    >
                                                        ✖
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    )}
                                    {purchasedItems.length > 0 && (
                                        <div className='fl-purchased-group'>
                                            <span className='fl-purchased-header'>
                                                ✓ Purchased ({purchasedItems.length})
                                            </span>
                                            {purchasedItems.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className='fl-cart-item fl-cart-item-checked'
                                                >
                                                    <input
                                                        type='checkbox'
                                                        checked={item.is_purchased}
                                                        onChange={() => handleTogglePurchased(item)}
                                                    />
                                                    <span className='fl-cart-item-name'>{item.name}</span>
                                                    <span className='fl-cart-item-qty'>{item.quantity}</span>
                                                    <div className='fl-item-actions'>
                                                        <button
                                                            type='button'
                                                            className='fl-action-btn'
                                                            onClick={() => startEditing(item)}
                                                        >
                                                            ✎ Edit
                                                        </button>
                                                        <button
                                                            type='button'
                                                            className='fl-action-btn'
                                                            onClick={() => handleDelete(item.id)}
                                                        >
                                                            ✖
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                            <div className='fl-list-footer-note'>
                                Tick a box when it’s in your basket. Untick it to move it back to your list.
                            </div>
                        </div>
                        </div>
                    </div>
                </div>
                <div className='fl-cart-sidebar'>
                    {activeRecipe && (
                        <div className='fl-sidebar-card'>
                            <img
                                src={activeRecipe.image}
                                alt={activeRecipe.title}
                                style={{
                                    width: '100%',
                                    height: '180px',
                                    objectFit: 'cover',
                                    borderRadius: '10px',
                                    marginBottom: '14px',
                                }}
                            />
                            <span className='fl-label-buy' style={{ display: 'block', marginBottom: '6px' }}>
                                ON YOUR MENU
                            </span>
                            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.35rem' }}>
                                {activeRecipe.title}
                            </h3>
                            <span className='fl-recipe-meta' style={{ display: 'block', marginBottom: '12px' }}>
                                {[activeRecipe.category, activeRecipe.area, `${activeRecipe.ingredientCount} ingredients`]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Link
                                    href={`/recipes/${activeRecipe.id}`}
                                    style={{ textDecoration: 'underline', fontWeight: 500 }}
                                >
                                    View recipe
                                </Link>
                                <button
                                    type='button'
                                    className='fl-action-btn'
                                    onClick={() => {
                                        localStorage.removeItem('cartRecipe');
                                        setActiveRecipe(null);
                                    }}
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}
                    <form className='fl-add-item-form' onSubmit={handleAddItem}>
                        <span className='fl-form-title'>Need anything else?</span>
                        <span className='fl-recipe-meta'>
                            Add your own items to your shopping list.
                        </span>
                        <span className='fl-form-label'>Item name</span>
                        <input className='fl-form-input' placeholder="e.g. Bananas" value={newName} onChange={(e) => setNewName(e.target.value)}></input>
                        <span className='fl-form-label'>Quantity & unit (optional)</span>
                        <input className='fl-form-input' placeholder="e.g. 4 or 1 bunch" value={newQty} onChange={(e) => setNewQty(e.target.value)}></input>
                        <button type="submit" className='fl-form-submit'>+ Add Item</button>
                    </form>
                    <div className='fl-sidebar-card'>
                        <div className='fl-action-card'>
                            <span className='fl-action-title'>Check your cupboard first.</span>
                            <span className='fl-action-text'>Already have something? Remove it with the bin icon to keep your shop simple.</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <footer className="site-footer">
            <div className="footer-brand">food lore.</div>
            <p>Good food. A little know-how. Your kind of people.</p>
            <span>Made for everyday cooks • © 2026 Food Lore</span>
        </footer>
    </div>
);
}