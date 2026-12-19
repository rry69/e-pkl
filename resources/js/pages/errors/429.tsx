import ErrorPage from '@/components/error-page';

export default function TooManyRequests() {
    return <ErrorPage status={429} />;
}
