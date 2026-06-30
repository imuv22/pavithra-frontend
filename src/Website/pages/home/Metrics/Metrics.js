import styles from './metrics.module.css';

const Metrics = ({counters}) => {

    return (
        <>
            <div className={styles.container}>
                {counters?.map((item) => (
                    <div className={styles.counterCol} key={item?._id}>
                    <h5>{item?.counts} </h5> <span>+</span>
                    <p>{item?.name}</p>
                </div>
                ))}
            </div>
        </>
    );
};

export default Metrics;
