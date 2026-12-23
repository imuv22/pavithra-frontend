// src/Dashboard/pages/shippingaddress/ShippingAddress.js
import React, { useEffect, useRef, useState } from 'react';
import styles from "./myaddress.module.css"
import AddAddress from '../../components/shippingAddress/AddAddress';
import Myprofile from '../myprofile/Myprofile';
import { useDispatch, useSelector } from 'react-redux';
import { CircularProgress } from '@mui/material';
import DeleteModal from '../../components/deleteAddress/DeleteAddress';
import {
    addShippingAddressThunk,
    deleteShippingAddress,
    deleteBillingAddress,
} from '../../../redux/userSlice';
const FIELDS = ['streetAddress', 'unit', 'city', 'state', 'country', 'pincode'];

const signature = (a) =>
    FIELDS.map((f) =>
        String(a?.[f] ?? '').toLowerCase().replace(/[.,#\s]/g, '')
    ).join('|');

const readLocal = (key) => {
    try {
        const stored = JSON.parse(localStorage.getItem(key));
        return Array.isArray(stored) ? stored : [];
    } catch {
        return [];
    }
};

const ShippingAddress = () => {
    const dispatch = useDispatch();
    const { user, isLoading } = useSelector(state => state.user);

    const [isPopupVisible, setIsPopupVisible] = useState(false);
    const [from, setFrom] = useState('');
    const [editingData, setEditingData] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [datas, setData] = useState([]);
    const attempted = useRef(new Set());

    // Same key Checkout.js uses
    const userKey = user?._id || user?.id || user?.email;
    const storageKey = userKey ? `checkoutAddresses_${userKey}` : null;

    // Copy checkout addresses into shippingAddress
    useEffect(() => {
        if (!storageKey) return;

        const saved = new Set((user?.shippingAddress || []).map(signature));
        const missing = [
            ...readLocal(storageKey).map((entry) => entry.address),
            ...(user?.billingAddress || []),
        ].filter((a) => {
            if (!a?.streetAddress) return false;
            const key = signature(a);
            if (saved.has(key) || attempted.current.has(key)) return false;
            attempted.current.add(key);
            return true;
        });

        const sync = async () => {
            for (const { _id, ...address } of missing) {
                await dispatch(addShippingAddressThunk(address));
            }
        };
        sync();
    }, [user, storageKey, dispatch]);

    const handleClose = () => setIsPopupVisible(false);

    const handleSignupClick = (from, data) => {
        setFrom(from);
        setEditingData(data);
        setIsPopupVisible(true);
    };

    // Remove every copy, otherwise the sync would add it back
    const deletedData = (id) => {
        const target = user?.shippingAddress?.find((a) => a._id === id);

        if (target) {
            const key = signature(target);
            attempted.current.add(key);

            if (storageKey) {
                localStorage.setItem(storageKey, JSON.stringify(
                    readLocal(storageKey).filter((e) => signature(e.address) !== key)
                ));
            }

            (user?.billingAddress || [])
                .filter((a) => signature(a) === key)
                .forEach((a) => dispatch(deleteBillingAddress(a._id)));
        }

        dispatch(deleteShippingAddress(id));
    };

    const openDeleteModal = (data) => {
        setData(data);
        setIsDeleteModalOpen(true);
    };

    const closeDeleteModal = () => setIsDeleteModalOpen(false);

    if (isLoading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 20 }}>
                <CircularProgress />
            </div>
        );
    }

    return (
        <>
            <Myprofile>
                <div className={styles.prodetailsContainer}>
                    <div className={styles.profileheader}>
                        <h2>Shipping Address</h2>
                        <button className={styles.editButton} onClick={() => handleSignupClick('add', null)}>
                            Add new address
                        </button>
                    </div>
                    <div className={styles.profilebodyContent} style={{ gap: 10, display: 'flex', flexWrap: 'wrap' }}>
                        {user?.shippingAddress?.map((address) => (
                            <div className={styles.card} key={address?._id}>
                                <div className={styles.header}>
                                    <span>Address Book</span>
                                </div>
                                <div className={styles.content}>
                                    <p className={styles.name}>{address?.firstName} {address?.lastName}</p>
                                    <p className={styles.address}>
                                        {[address?.streetAddress, address?.unit, address?.city,
                                            address?.state, address?.country, address?.pincode]
                                            .filter(Boolean).join(', ')}
                                    </p>
                                    <div className={styles.phoneinshipping}>
                                        <p className={styles.phnum}>{address?.phone}</p>
                                    </div>
                                </div>
                                <div className={styles.orderbuttons}>
                                    <button className={styles.trackOrderBtn} onClick={() => handleSignupClick('edit', address)}>Edit Address</button>
                                    <button className={styles.trackOrderBtn} onClick={() => openDeleteModal(address?._id)}>Delete Address</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </Myprofile>
            {isPopupVisible && (
                <AddAddress onClose={handleClose} from={from} data={editingData} />
            )}
            <DeleteModal
                closeModal={closeDeleteModal}
                open={isDeleteModalOpen}
                data={datas}
                heading={"Delete Address"}
                handleSubject={deletedData}
                description={'Are you sure you want to delete this shipping address?'}
            />
        </>
    );
};

export default ShippingAddress;