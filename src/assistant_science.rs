//! Reproducible, bounded paired-sample sign test.
//! No distribution fitting, causal inference, medical decision or model-generated statistics.
use serde::Serialize;

const MAX_PAIRS: usize = 512;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ScienceError { LengthMismatch, SampleSize, NonFinite, NumericRange }

#[derive(Debug, PartialEq, Serialize)]
pub struct MedianInterval {
    pub lower: f64,
    pub upper: f64,
    pub nominal_coverage: f64,
    /// Binomial coverage under independent, continuous paired differences.
    pub continuous_model_coverage: f64,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct PairedResult {
    pub method: &'static str,
    pub pairs: usize,
    pub positive: usize,
    pub negative: usize,
    pub ties: usize,
    /// Median of after-minus-before, including zero differences.
    pub median_difference: f64,
    /// Positive fraction among nonzero differences; None when all are ties.
    pub positive_fraction_nonzero: Option<f64>,
    /// Two-sided exact binomial p-value under equal sign probabilities,
    /// conditional on the number of nonzero differences.
    pub p_value: Option<f64>,
    pub median_interval: Option<MedianInterval>,
    pub assumptions: &'static str,
    pub limitations: &'static str,
}

// For n <= 512, the initial mass 2^-n is representable as f64.
// The recurrence avoids overflowing binomial coefficients.
fn lower_tail(n: usize, k: usize) -> f64 {
    let mut mass=2f64.powi(-(n as i32));
    let mut total=mass;
    for j in 0..k {
        mass *= (n-j) as f64 / (j+1) as f64;
        total += mass;
    }
    total.min(1.0)
}

pub fn paired_sign(before:&[f64],after:&[f64])->Result<PairedResult,ScienceError>{
    if before.len()!=after.len(){return Err(ScienceError::LengthMismatch)}
    let n=before.len();
    if !(1..=MAX_PAIRS).contains(&n){return Err(ScienceError::SampleSize)}
    let mut differences=Vec::with_capacity(n);
    let (mut positive,mut negative,mut ties)=(0usize,0usize,0usize);
    for (&a,&b) in before.iter().zip(after){
        if !a.is_finite()||!b.is_finite(){return Err(ScienceError::NonFinite)}
        let d=b-a;
        if !d.is_finite(){return Err(ScienceError::NumericRange)}
        if d>0.0{positive+=1}else if d<0.0{negative+=1}else{ties+=1}
        differences.push(d);
    }
    differences.sort_by(f64::total_cmp);
    let median=if n%2==1{differences[n/2]}else{
        // Avoid intermediate overflow for two large finite values.
        differences[n/2-1]*0.5+differences[n/2]*0.5
    };
    let nonzero=positive+negative;
    let (positive_fraction_nonzero,p_value)=if nonzero==0{(None,None)}else{
        (Some(positive as f64/nonzero as f64),
         Some((2.0*lower_tail(nonzero,positive.min(negative))).min(1.0)))
    };
    // Tightest central order-statistic interval with coverage >= .95.
    // Includes zeros; no finite two-sided interval at this coverage for n<6.
    let mut interval=None;
    for k in 1..=(n/2) {
        let coverage=1.0-2.0*lower_tail(n,k-1);
        if coverage<0.95{break}
        interval=Some(MedianInterval{lower:differences[k-1],upper:differences[n-k],
            nominal_coverage:0.95,continuous_model_coverage:coverage});
    }
    Ok(PairedResult{
        method:"paired_sign_test_exact_binomial_v1",pairs:n,positive,negative,ties,
        median_difference:median,positive_fraction_nonzero,p_value,median_interval:interval,
        assumptions:"Correctly paired observations; independent pairs. Sign-test null: equally likely positive and negative signs conditional on nonzero differences. Median interval coverage uses independent continuous differences with a common distribution.",
        limitations:"Ties are excluded from the sign-test p-value but included in the median and interval. For all ties no p-value is reported. Interval coverage can be conservative with discrete data. No automatic missing-data handling, multiplicity adjustment, causal inference or representativeness claim.",
    })
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn exact_all_positive_and_interval(){
        let r=paired_sign(&[0.;6],&[1.,2.,3.,4.,5.,6.]).unwrap();
        assert_eq!(r.p_value,Some(0.03125));
        assert_eq!(r.median_difference,3.5);
        assert_eq!(r.positive_fraction_nonzero,Some(1.));
        let ci=r.median_interval.unwrap();
        assert_eq!((ci.lower,ci.upper,ci.continuous_model_coverage),(1.,6.,0.96875));
    }
    #[test]
    fn balanced_and_ties(){
        let r=paired_sign(&[0.;5],&[-2.,-1.,0.,1.,2.]).unwrap();
        assert_eq!((r.positive,r.negative,r.ties),(2,2,1));
        assert_eq!(r.p_value,Some(1.));
        assert_eq!(r.median_difference,0.);
        assert!(r.median_interval.is_none());
        let r=paired_sign(&[1.;6],&[1.;6]).unwrap();
        assert!(r.p_value.is_none()&&r.positive_fraction_nonzero.is_none());
    }
    #[test]
    fn rejects_invalid_and_overflow(){
        assert_eq!(paired_sign(&[1.],&[]),Err(ScienceError::LengthMismatch));
        assert_eq!(paired_sign(&[],&[]),Err(ScienceError::SampleSize));
        assert_eq!(paired_sign(&[f64::NAN],&[0.]),Err(ScienceError::NonFinite));
        assert_eq!(paired_sign(&[-f64::MAX],&[f64::MAX]),Err(ScienceError::NumericRange));
        assert_eq!(paired_sign(&[0.;MAX_PAIRS+1],&[1.;MAX_PAIRS+1]),Err(ScienceError::SampleSize));
    }
    #[test]
    fn large_sample_tail_remains_finite_and_nonzero(){
        let r=paired_sign(&[0.;MAX_PAIRS],&[1.;MAX_PAIRS]).unwrap();
        assert_eq!(r.p_value,Some(2f64.powi(1-MAX_PAIRS as i32)));
        assert_eq!(r.median_difference,1.);
    }
}
