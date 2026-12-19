import ErrorPage from '@/components/error-page';

export default function ServerError() {
    return <ErrorPage status={500} />;
}
