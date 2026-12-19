import ErrorPage from '@/components/error-page';

export default function ServiceUnavailable() {
    return <ErrorPage status={503} />;
}
