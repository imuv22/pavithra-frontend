import React, { useEffect, useState } from 'react'
import styles from './addSlides.module.css'
import { Slide } from '@mui/material';
const AddSliders = ({ brandSlidersData = [] }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

 

  return (
    <div className={styles.container}>

      <div className={styles.wrapper}>
        <div className={styles.slider}>

          <div className={styles.slidetrack}>
            {brandSlidersData?.map((brand, index) => {
              // console.log('brand',brand);
              
              return (
                  <div className={styles.slide}>
                    <span className={styles.logotext}>{brand}</span>
                  <img
                      src="/assets/Mask.svg"
                      alt="Logo"
                      className={styles.mainImg_1}
                    />
                  </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default AddSliders