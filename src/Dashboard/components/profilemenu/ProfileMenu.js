import React, { useState } from 'react';
import styles from './profilemenu.module.css';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import LogoutConfirmation from '../logout/logout';


const ProfileMenu = () => {
    const navigate = useNavigate()
    const { user } = useSelector((state) => state.user)
    const [showLogoutmodel, setShowLogoutModel] = useState(false)
    const location = useLocation()
    const isActive = location.pathname.startsWith("/orderDetails/");

    return (
        <>
            <div className={styles.profileMenu}>
                <div className={styles.userInfo}>
                    {user?.profileImg ?
                        <img
                            src={user?.profileImg}
                            alt="User Avatar"
                            className={styles.profileAvatar}
                        />
                        :
                        <img
                            src="/assets/proimage.jpg"
                            alt="User Avatar"
                            className={styles.profileAvatar}
                        />
                    }
                    <span className={styles.userName}>{user?.firstName} {user?.lastName}</span>
                </div>
                <ul className={styles.profilemenuList}>
                    <li className={`${styles.profilemenuItem}  ${(location.pathname == '/myprofile' || location.pathname == '/editprofile') && styles.profileactive}`} onClick={() => navigate('/myprofile')}>
                        <span className={styles.profileicon}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M21 21H13V15H21V21ZM11 21H3V11H11V21ZM21 13H13V3H21V13ZM11 9H3V3H11V9Z" fill="#1A1A1A" />
                            </svg>
                        </span>
                        My Profile
                    </li>
                    <li className={`${styles.profilemenuItem}  ${(location.pathname == '/orders' || isActive) && styles.profileactive}`} onClick={() => navigate('/orders')}>
                        <span className={styles.profileicon}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M4 20V13H11L7.783 16.22C8.33247 16.7819 8.98837 17.2287 9.71241 17.5343C10.4364 17.8399 11.2141 17.9983 12 18C13.2393 17.9982 14.4475 17.6127 15.4589 16.8965C16.4702 16.1802 17.2349 15.1684 17.648 14H17.666C17.78 13.675 17.867 13.34 17.925 13H19.937C19.6934 14.9333 18.7527 16.7111 17.2913 18C15.83 19.2888 13.9485 20 12 20H11.99C10.9398 20.0032 9.89944 19.798 8.9291 19.3963C7.95876 18.9946 7.07772 18.4045 6.337 17.66L4 20ZM6.074 11H4.062C4.30548 9.06751 5.24564 7.29019 6.70616 6.00145C8.16667 4.7127 10.0472 4.00108 11.995 4.00004H12C13.0504 3.99671 14.0909 4.20183 15.0615 4.6035C16.032 5.00517 16.9132 5.59541 17.654 6.34004L20 4.00004V11H13L16.222 7.78004C15.672 7.21752 15.0153 6.77035 14.2903 6.46471C13.5654 6.15907 12.7867 6.0011 12 6.00004C10.7607 6.00187 9.55246 6.38738 8.54114 7.10361C7.52982 7.81985 6.76508 8.83166 6.352 10H6.334C6.219 10.325 6.132 10.66 6.075 11H6.074Z" fill="#CCCCCC" />
                            </svg>
                        </span>
                        My Orders
                    </li>
                    <li className={`${styles.profilemenuItem}  ${location.pathname === '/shippingAddress' && styles.profileactive}`} onClick={() => navigate('/shippingAddress')}>
                        <span className={styles.profileicon}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M16.6603 14.4939C17.5224 13.5831 18.0986 12.4397 18.3179 11.2049C18.5371 9.97016 18.3897 8.69822 17.8939 7.54632C17.3981 6.39442 16.5756 5.41305 15.5281 4.72351C14.4807 4.03398 13.2541 3.6665 12 3.6665C10.7459 3.6665 9.51935 4.03398 8.47186 4.72351C7.42438 5.41305 6.60191 6.39442 6.10611 7.54632C5.61031 8.69822 5.46292 9.97016 5.68215 11.2049C5.90138 12.4397 6.47763 13.5831 7.33967 14.4939C7.83436 13.7045 8.52158 13.0538 9.33678 12.603C10.152 12.1521 11.0684 11.9158 12 11.9163C12.9316 11.9158 13.848 12.1521 14.6632 12.603C15.4784 13.0538 16.1656 13.7045 16.6603 14.4939V14.4939ZM8.68625 15.8442L12 19.157L15.3138 15.8442C15.0166 15.2168 14.5474 14.6866 13.9608 14.3154C13.3742 13.9442 12.6942 13.7471 12 13.7471C11.3058 13.7471 10.6258 13.9442 10.0392 14.3154C9.45259 14.6866 8.98342 15.2168 8.68625 15.8442V15.8442ZM12 21.7503L6.16634 15.9166C5.01256 14.7628 4.22684 13.2928 3.90852 11.6925C3.5902 10.0921 3.75358 8.43333 4.37801 6.92585C5.00243 5.41836 6.05986 4.12989 7.41656 3.22338C8.77326 2.31686 10.3683 1.83301 12 1.83301C13.6317 1.83301 15.2267 2.31686 16.5834 3.22338C17.9402 4.12989 18.9976 5.41836 19.622 6.92585C20.2464 8.43333 20.4098 10.0921 20.0915 11.6925C19.7732 13.2928 18.9874 14.7628 17.8337 15.9166L12 21.7503ZM12 9.16627C12.2431 9.16627 12.4763 9.06969 12.6482 8.89778C12.8201 8.72588 12.9167 8.49272 12.9167 8.2496C12.9167 8.00649 12.8201 7.77333 12.6482 7.60142C12.4763 7.42951 12.2431 7.33294 12 7.33294C11.7569 7.33294 11.5237 7.42951 11.3518 7.60142C11.1799 7.77333 11.0833 8.00649 11.0833 8.2496C11.0833 8.49272 11.1799 8.72588 11.3518 8.89778C11.5237 9.06969 11.7569 9.16627 12 9.16627V9.16627ZM12 10.9996C11.2707 10.9996 10.5712 10.7099 10.0555 10.1941C9.53973 9.67842 9.25 8.97895 9.25 8.2496C9.25 7.52026 9.53973 6.82078 10.0555 6.30506C10.5712 5.78933 11.2707 5.4996 12 5.4996C12.7293 5.4996 13.4288 5.78933 13.9445 6.30506C14.4603 6.82078 14.75 7.52026 14.75 8.2496C14.75 8.97895 14.4603 9.67842 13.9445 10.1941C13.4288 10.7099 12.7293 10.9996 12 10.9996Z" fill="#CCCCCC" />
                            </svg></span>
                        Address
                    </li>
                    <li className={styles.profilemenuItem} onClick={() => setShowLogoutModel(true)}>
                        <span className={styles.profileicon}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M19 21H10C9.46957 21 8.96086 20.7893 8.58579 20.4142C8.21071 20.0391 8 19.5304 8 19V15H10V19H19V5H10V9H8V5C8 4.46957 8.21071 3.96086 8.58579 3.58579C8.96086 3.21071 9.46957 3 10 3H19C19.5304 3 20.0391 3.21071 20.4142 3.58579C20.7893 3.96086 21 4.46957 21 5V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21ZM12 16V13H3V11H12V8L17 12L12 16Z" fill="#CCCCCC" />
                            </svg></span>
                        Log-out
                    </li>
                </ul>
                {showLogoutmodel && (
                    <LogoutConfirmation onClose={() => setShowLogoutModel(false)} />
                )}
            </div>
        </>
    );
};

export default ProfileMenu;
