import { useCallback, useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

export const useFirestore = (name) => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => onSnapshot(
    query(collection(db, name), orderBy('createdAt', 'desc')),
    (snapshot) => {
      setDocuments(snapshot.docs.map((d) => {
        const data = d.data();
        return { ...data, id: d.id, createdAt: data.createdAt?.toDate?.() || new Date(), updatedAt: data.updatedAt?.toDate?.() || null };
      }));
      setError(null);
      setLoading(false);
    },
    (err) => { console.error(name, err); setError(err); setLoading(false); },
  ), [name]);

  const addDocument = useCallback((data) => addDoc(collection(db, name), { ...data, createdAt: serverTimestamp() }), [name]);
  const updateDocument = useCallback((id, data) => updateDoc(doc(db, name, id), { ...data, updatedAt: serverTimestamp() }), [name]);
  const deleteDocument = useCallback((id) => deleteDoc(doc(db, name, id)), [name]);

  return { documents, loading, error, addDocument, updateDocument, deleteDocument };
};
