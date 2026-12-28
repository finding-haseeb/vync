import { useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'

export const useSubscription = () => {
  const [isProcessing, setIsProcessing] = useState(false)
  const onSubscribe = async () => {
    setIsProcessing(true)
    try {
      const response = await axios.get('/api/payment')
      if (response.data.status === 200) {
        return (window.location.href = `${response.data.session_url}`)
      }
      toast.error(response.data.message ?? 'Could not start payment')
    } catch (error) {
      console.log(error, '🔴')
      toast.error('Could not start payment')
    }
    setIsProcessing(false)
  }
  return { onSubscribe, isProcessing }
}
